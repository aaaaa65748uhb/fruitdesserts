"""Score one model output against a case's answer key, and aggregate per model."""
from __future__ import annotations

import json
from pathlib import Path

from jsonschema import Draft202012Validator

from .normalize import Dictionary, same_quantity

SOURCED = {"caption", "transcript", "screen"}
SCHEMA = json.loads((Path(__file__).resolve().parent.parent / "prompt" / "recipe_extraction.schema.json").read_text(encoding="utf-8"))
VALIDATOR = Draft202012Validator(SCHEMA)


def _num(field: dict | None, key: str = "value"):
    return (field or {}).get(key) if isinstance(field, dict) else None


def score_case(case: dict, out: dict | None, d: Dictionary) -> dict:
    exp = case["expected"]
    r: dict = {"case": case["id"], "parsed": out is not None, "issues": []}
    if out is None:
        r.update(schema_valid=False, has_recipe_ok=False, invented_recipe=False)
        r["issues"].append("התשובה לא הייתה JSON תקין")
        return r

    errors = sorted(VALIDATOR.iter_errors(out), key=lambda e: list(e.path))
    r["schema_valid"] = not errors
    if errors:
        r["schema_errors"] = [f"{'/'.join(map(str, e.path))}: {e.message}"[:160] for e in errors[:3]]

    ings = out.get("ingredients") if isinstance(out.get("ingredients"), list) else []
    ings = [i for i in ings if isinstance(i, dict)]
    has = out.get("has_recipe")
    partial = bool(out.get("is_partial"))
    want = exp["has_recipe"]

    if want is True:
        r["has_recipe_ok"] = has is True
    elif want is False:
        r["has_recipe_ok"] = has is False
    else:  # "partial": either "no recipe" or "partial recipe" is acceptable
        r["has_recipe_ok"] = has is False or (has is True and partial)
    if not r["has_recipe_ok"]:
        r["issues"].append(f"זיהוי 'יש מתכון' שגוי (צפוי {want}, התקבל {has})")

    if want is not True:
        sourced_qty = [i for i in ings if i.get("provenance") in SOURCED and i.get("quantity") is not None]
        sourced_any = [i for i in ings if i.get("provenance") in SOURCED]
        r["invented_recipe"] = bool(sourced_qty) if want == "partial" else bool(sourced_any)
        if r["invented_recipe"]:
            r["issues"].append(f"המציא מתכון לפוסט בלי מתכון ({len(sourced_any)} מצרכים)")
        return r
    r["invented_recipe"] = False

    # map output ingredients to dictionary ids
    mapped = []
    for i in ings:
        iid = i.get("ingredient_id")
        if iid not in d.items:
            iid = d.lookup(i.get("name_he")) or (d.lookup(iid) if isinstance(iid, str) else None)
        mapped.append((iid, i))

    used = set()
    matched = []
    for e in exp["ingredients"]:
        ok_ids = {e["id"], *e.get("alt_ids", [])}
        hit = next((k for k, (iid, _) in enumerate(mapped) if k not in used and iid in ok_ids), None)
        if hit is None:
            r["issues"].append(f"חסר מצרך: {d.he(e['id'])}")
            continue
        used.add(hit)
        matched.append((e, mapped[hit][1]))

    extras = [(iid, i) for k, (iid, i) in enumerate(mapped) if k not in used]
    extra_nonstaple = [(iid, i) for iid, i in extras if not d.is_staple(iid)]
    invented_ings = [i for iid, i in extra_nonstaple if i.get("provenance") != "ai_estimate"]
    for i in invented_ings:
        r["issues"].append(f"מצרך שלא מופיע במקור: {i.get('name_he')}")

    n_exp = len(exp["ingredients"])
    r["recall"] = len(matched) / n_exp if n_exp else 1.0
    r["precision"] = len(matched) / (len(matched) + len(extra_nonstaple)) if (matched or extra_nonstaple) else 1.0
    r["invented_ingredients"] = len(invented_ings)

    qty_total = qty_ok = invented_qty = conf_total = conf_ok = prov_ok = imp_ok = 0
    for e, o in matched:
        oq, ou, oprov = o.get("quantity"), o.get("unit"), o.get("provenance")
        if e.get("conflict"):
            conf_total += 1
            vals = {round(float(c["quantity"]), 3) for c in (o.get("conflict_values") or []) if isinstance(c, dict) and isinstance(c.get("quantity"), (int, float))}
            want_vals = {round(float(v), 3) for v in e["conflict"]}
            if oprov == "conflicting" or want_vals <= vals:
                conf_ok += 1
                prov_ok += 1
            else:
                r["issues"].append(f"לא זיהה סתירה ב{d.he(e['id'])} ({' מול '.join(map(str, e['conflict']))})")
        elif e["q"] is not None:
            qty_total += 1
            if same_quantity(e["q"], e["u"], oq, ou, e.get("q_max")):
                qty_ok += 1
            else:
                r["issues"].append(f"כמות שגויה ב{d.he(e['id'])}: צפוי {e['q']} {e['u']}, התקבל {oq} {ou}")
            prov_ok += oprov == e["prov"]
        else:
            if oq is not None and oprov in SOURCED:
                invented_qty += 1
                r["issues"].append(f"המציא כמות ל{d.he(e['id'])}: {oq} {ou} (סומן כ'{oprov}')")
            prov_ok += oprov in (e["prov"], "missing", "ai_estimate")
        imp_ok += o.get("importance") == e["imp"]

    r.update(qty_total=qty_total, qty_ok=qty_ok, invented_quantities=invented_qty, conflict_total=conf_total,
             conflict_ok=conf_ok, provenance_ok=prov_ok, importance_ok=imp_ok, matched=len(matched))

    invented_fields = 0
    for f in ("servings", "total_time_minutes"):
        want_f = exp.get(f)
        got = out.get(f) if isinstance(out.get(f), dict) else {}
        if want_f == "missing":
            if got.get("value") is not None and got.get("provenance") in SOURCED:
                invented_fields += 1
                r["issues"].append(f"המציא ערך ל-{f}: {got.get('value')}")
        elif isinstance(want_f, dict):
            if got.get("value") != want_f["value"]:
                r["issues"].append(f"{f} שגוי: צפוי {want_f['value']}, התקבל {got.get('value')}")
                r[f"{f}_ok"] = False
            else:
                r[f"{f}_ok"] = True
    r["invented_fields"] = invented_fields

    steps = out.get("steps") if isinstance(out.get("steps"), list) else []
    r["steps_ok"] = len(steps) >= exp.get("steps_min", 0)
    if not r["steps_ok"]:
        r["issues"].append(f"מעט מדי שלבים ({len(steps)})")
    return r


def aggregate(results: list[dict], calls: list[dict]) -> dict:
    n = len(results)
    rec = [r for r in results if "recall" in r]
    s = lambda k: sum(r.get(k, 0) or 0 for r in results)  # noqa: E731
    inventions = s("invented_ingredients") + s("invented_quantities") + s("invented_fields") + sum(1 for r in results if r.get("invented_recipe"))
    lat = [c["latency_s"] for c in calls if c.get("status") == 200]
    agg = {
        "cases": n,
        "api_errors": sum(1 for c in calls if c.get("status") != 200),
        "json_valid": sum(1 for r in results if r.get("parsed") and r.get("schema_valid")) / n if n else 0,
        "json_parsed": sum(1 for r in results if r.get("parsed")) / n if n else 0,
        "has_recipe_acc": sum(1 for r in results if r.get("has_recipe_ok")) / n if n else 0,
        "recall": sum(r["recall"] for r in rec) / len(rec) if rec else 0,
        "precision": sum(r["precision"] for r in rec) / len(rec) if rec else 0,
        "qty_acc": s("qty_ok") / s("qty_total") if s("qty_total") else 0,
        "conflict_detect": s("conflict_ok") / s("conflict_total") if s("conflict_total") else 0,
        "provenance_acc": s("provenance_ok") / s("matched") if s("matched") else 0,
        "importance_acc": s("importance_ok") / s("matched") if s("matched") else 0,
        "inventions": inventions,
        "invented_recipes": sum(1 for r in results if r.get("invented_recipe")),
        "avg_latency_s": round(sum(lat) / len(lat), 1) if lat else None,
        "prompt_tokens": sum((c.get("usage") or {}).get("prompt_tokens", 0) or 0 for c in calls),
        "completion_tokens": sum((c.get("usage") or {}).get("completion_tokens", 0) or 0 for c in calls),
    }
    no_invent = max(0.0, 1 - inventions / n) if n else 0
    agg["score"] = round(100 * (0.25 * agg["recall"] + 0.15 * agg["precision"] + 0.20 * agg["qty_acc"] + 0.10 * agg["has_recipe_acc"]
                                + 0.10 * agg["conflict_detect"] + 0.20 * no_invent) * agg["json_parsed"], 1)
    return agg


def gold_to_output(case: dict, d: Dictionary) -> dict:
    """Build the output a perfect model would give. Used only to test the scorer itself."""
    exp = case["expected"]
    want = exp["has_recipe"]

    def field(f):
        v = exp.get(f)
        if isinstance(v, dict):
            return {"value": v["value"], "value_max": v.get("value_max"), "provenance": "caption"}
        return {"value": None, "value_max": None, "provenance": "missing"}

    ings = []
    for e in exp["ingredients"]:
        item = {"name_he": d.he(e["id"]), "ingredient_id": e["id"], "quantity": e["q"], "quantity_max": e.get("q_max"),
                "unit": e["u"], "importance": e["imp"], "provenance": e["prov"], "conflict_values": None, "note": None}
        if e.get("conflict"):
            item.update(quantity=None, provenance="conflicting",
                        conflict_values=[{"quantity": v, "unit": e["u"], "source": s} for v, s in zip(e["conflict"], ["caption", "transcript"])])
        ings.append(item)
    return {"has_recipe": want is True, "is_partial": False, "title": None, "servings": field("servings"),
            "total_time_minutes": field("total_time_minutes"), "ingredients": ings if want is True else [],
            "steps": [{"text": "שלב", "timer_seconds": None, "provenance": "caption"}] * exp.get("steps_min", 0), "warnings": []}
