"""Write a Hebrew Markdown report from a benchmark summary."""
from __future__ import annotations

from pathlib import Path


def pct(x) -> str:
    return f"{round(100 * x)}%" if isinstance(x, (int, float)) else "—"


def write_report(summary: dict, path: Path) -> None:
    models = sorted(summary["models"].items(), key=lambda kv: kv[1]["aggregate"]["score"], reverse=True)
    lines = [
        f"# דוח בדיקת חילוץ מתכונים בעברית · ריצה {summary['run']}",
        "",
        f"{len(summary['cases'])} מקרי בדיקה. מקרים שמתחילים ב-syn נכתבו על ידי Claude לבדיקה ואינם פוסטים אמיתיים.",
        "",
        "| מודל | ציון | JSON תקין | זיהוי 'יש מתכון' | מצרכים שנמצאו | דיוק מצרכים | כמויות נכונות | סתירות שזוהו | המצאות | זמן ממוצע |",
        "|---|---|---|---|---|---|---|---|---|---|",
    ]
    for mid, m in models:
        a = m["aggregate"]
        lat = f"{a['avg_latency_s']} שנ׳" if a["avg_latency_s"] is not None else "—"
        lines.append(f"| `{mid}` | **{a['score']}** | {pct(a['json_valid'])} | {pct(a['has_recipe_acc'])} | {pct(a['recall'])} | "
                     f"{pct(a['precision'])} | {pct(a['qty_acc'])} | {pct(a['conflict_detect'])} | {a['inventions']} | {lat} |")
    lines += [
        "",
        "**איך לקרוא:** \"מצרכים שנמצאו\" הוא כמה מהמצרכים במקור המודל מצא. \"דיוק מצרכים\" הוא כמה מהמצרכים שהחזיר באמת הופיעו במקור. "
        "\"המצאות\" סופר מצרכים, כמויות ושדות שהמודל המציא וסימן כאילו נלקחו מהמקור, וגם מתכונים שהומצאו לפוסטים בלי מתכון. היעד: 0.",
        "הציון המשוקלל: 25% מצרכים שנמצאו, 15% דיוק, 20% כמויות, 10% זיהוי 'יש מתכון', 10% סתירות, 20% בלי המצאות.",
        "",
    ]
    for mid, m in models:
        a = m["aggregate"]
        lines += [f"## `{mid}`", "",
                  f"שגיאות API: {a['api_errors']} · מקור נכון לכל מצרך: {pct(a['provenance_acc'])} · חשיבות נכונה: {pct(a['importance_acc'])} · "
                  f"טוקנים: {a['prompt_tokens']:,} קלט, {a['completion_tokens']:,} פלט", ""]
        bad = [r for r in m["results"] if r["issues"]]
        if not bad:
            lines += ["כל המקרים עברו בלי בעיות.", ""]
        for r in bad:
            lines.append(f"- **{r['case']}**: " + "; ".join(r["issues"][:6]))
        lines.append("")
    path.write_text("\n".join(lines), encoding="utf-8")
