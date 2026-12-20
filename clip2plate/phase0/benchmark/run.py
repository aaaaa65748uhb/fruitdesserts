"""Run the Clip2Plate Phase 0 Hebrew recipe-extraction benchmark.

Examples:
  python run.py --dry-run                      # check the cases and the scorer, no network
  python run.py --list-models --filter nemotron
  python run.py                                # all enabled models in models.json, all cases
  python run.py --models google/gemma-3-27b-it --limit 3
"""
from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from bench import client  # noqa: E402
from bench.normalize import Dictionary  # noqa: E402
from bench.report import write_report  # noqa: E402
from bench.score import aggregate, gold_to_output, score_case  # noqa: E402

SYSTEM = (HERE / "prompt" / "system_prompt.md").read_text(encoding="utf-8")


def load_cases(pattern: str) -> list[dict]:
    files = sorted(glob.glob(str(HERE / pattern)))
    return [json.loads(Path(f).read_text(encoding="utf-8")) for f in files]


def user_message(case: dict, d: Dictionary) -> str:
    src = case["input"]
    parts = [f"PLATFORM: {case.get('platform', 'unknown')}"]
    for key, label in (("caption", "CAPTION"), ("transcript", "TRANSCRIPT"), ("screen", "SCREEN")):
        parts.append(f"{label}:\n{src.get(key) or '(none)'}")
    parts.append("INGREDIENT LIST (id: Hebrew name):\n" + d.prompt_list())
    return "\n\n".join(parts)


def dry_run(cases: list[dict], d: Dictionary) -> int:
    results = [score_case(c, gold_to_output(c, d), d) for c in cases]
    agg = aggregate(results, [{"status": 200, "latency_s": 0}] * len(results))
    bad = [r for r in results if r["issues"] or not r.get("schema_valid")]
    print(f"{len(cases)} cases checked. Perfect-answer score: {agg['score']} (should be 100.0)")
    for r in bad:
        print("  problem in", r["case"], r.get("schema_errors"), r["issues"])
    return 0 if not bad and agg["score"] == 100.0 else 1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--list-models", action="store_true")
    ap.add_argument("--filter", default="")
    ap.add_argument("--models", default="")
    ap.add_argument("--cases", default="cases/*/*.json")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--sleep", type=float, default=1.6, help="seconds between calls (free tier is about 40 per minute)")
    ap.add_argument("--max-tokens", type=int, default=4096)
    args = ap.parse_args()

    d = Dictionary(HERE / "data" / "ingredients_he.json")
    cases = load_cases(args.cases)
    if args.limit:
        cases = cases[: args.limit]

    if args.dry_run:
        return dry_run(cases, d)

    if args.list_models:
        ids = client.list_models()
        for i in ids:
            if args.filter.lower() in i.lower():
                print(i)
        print(f"({len(ids)} models in the catalog)")
        return 0

    cfg = json.loads((HERE / "models.json").read_text(encoding="utf-8"))
    if args.models:
        models = [{"id": m.strip()} for m in args.models.split(",") if m.strip()]
    else:
        models = [m for m in cfg["candidates"] if m.get("enabled", True)]
    try:
        catalog = set(client.list_models())
    except Exception as e:  # noqa: BLE001
        print("Could not read the model catalog:", e)
        return 2
    missing = [m["id"] for m in models if m["id"] not in catalog]
    if missing:
        print("Not in the catalog, skipped:", ", ".join(missing))
    models = [m for m in models if m["id"] in catalog]
    if not models:
        print("No models to run.")
        return 2

    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M")
    out_dir = HERE / "results" / stamp
    (out_dir / "raw").mkdir(parents=True, exist_ok=True)
    summary = {"run": stamp, "cases": [c["id"] for c in cases], "models": {}}
    for m in models:
        mid = m["id"]
        results, calls = [], []
        print(f"\n== {mid}")
        for c in cases:
            call = client.chat(mid, SYSTEM, user_message(c, d), max_tokens=args.max_tokens, extra_body=m.get("extra_body"))
            out = client.extract_json(call["text"]) or client.extract_json(call.get("reasoning", ""))
            res = score_case(c, out, d)
            if call.get("status") != 200:
                res["issues"].insert(0, f"שגיאת API: {call.get('status')} {str(call.get('error'))[:120]}")
            results.append(res)
            calls.append(call)
            safe = mid.replace("/", "__")
            (out_dir / "raw" / f"{safe}__{c['id']}.json").write_text(
                json.dumps({"call": call, "parsed": out, "score": res}, ensure_ascii=False, indent=1), encoding="utf-8")
            flag = "OK " if not res["issues"] else f"{len(res['issues'])} issues"
            print(f"  {c['id']:<34} {call.get('latency_s')}s  {flag}")
            time.sleep(args.sleep)
        summary["models"][mid] = {"aggregate": aggregate(results, calls), "results": results}
        print("  score:", summary["models"][mid]["aggregate"]["score"])
    (out_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding="utf-8")
    write_report(summary, out_dir / "report.md")
    print(f"\nReport: {out_dir / 'report.md'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
