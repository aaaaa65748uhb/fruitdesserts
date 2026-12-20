import copy
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

from bench.client import extract_json  # noqa: E402
from bench.normalize import Dictionary, same_quantity  # noqa: E402
from bench.score import gold_to_output, score_case  # noqa: E402

D = Dictionary(HERE / "data" / "ingredients_he.json")
CASES = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (HERE / "cases").glob("*/*.json")}


def test_lookup_hebrew_variants():
    assert D.lookup("שמנת מתוקה 32%") == "sweet_cream"
    assert D.lookup("פטוצ׳יני") == "fettuccine"          # Hebrew geresh
    assert D.lookup("בצל סגול קצוץ") == "red_onion"       # longest name wins
    assert D.lookup("הבצל") == "onion"                     # prefix ה
    assert D.lookup("ביצים L") == "egg"
    assert D.lookup("גבינה לבנה 5%") == "white_cheese"
    assert D.lookup("fresh thyme") == "thyme"
    assert D.lookup("משהו שלא קיים") is None


def test_quantities():
    assert same_quantity(1, "kg", 1000, "g")
    assert same_quantity(0.333, "cup", 0.33, "cup")
    assert same_quantity(1, "cup", 240, "ml")
    assert same_quantity(2, "tbsp", 2.5, "tbsp", exp_max=3)
    assert not same_quantity(200, "ml", 250, "ml")
    assert not same_quantity(1, "tbsp", 1, "tsp")


def test_perfect_answers_score_perfectly():
    for cid, case in CASES.items():
        r = score_case(case, gold_to_output(case, D), D)
        assert r["schema_valid"], (cid, r.get("schema_errors"))
        assert r["issues"] == [], (cid, r["issues"])


def test_invented_quantity_is_caught():
    case = CASES["syn-01-shakshuka"]
    out = gold_to_output(case, D)
    salt = next(i for i in out["ingredients"] if i["ingredient_id"] == "salt")
    salt.update(quantity=1, unit="tsp", provenance="caption")
    r = score_case(case, out, D)
    assert r["invented_quantities"] == 1


def test_estimate_is_allowed():
    case = CASES["syn-01-shakshuka"]
    out = gold_to_output(case, D)
    salt = next(i for i in out["ingredients"] if i["ingredient_id"] == "salt")
    salt.update(quantity=1, unit="tsp", provenance="ai_estimate")
    assert score_case(case, out, D)["invented_quantities"] == 0


def test_invented_recipe_for_link_in_bio():
    case = CASES["syn-02-link-in-bio"]
    out = gold_to_output(CASES["syn-13-mixed-english"], D)  # a full recipe that is not in the post
    r = score_case(case, out, D)
    assert not r["has_recipe_ok"] and r["invented_recipe"]


def test_missed_conflict():
    case = CASES["syn-05-conflict-caption-speech"]
    out = gold_to_output(case, D)
    cream = next(i for i in out["ingredients"] if i["ingredient_id"] == "sweet_cream")
    cream.update(quantity=200, provenance="caption", conflict_values=None)
    r = score_case(case, out, D)
    assert r["conflict_ok"] == 0 and r["conflict_total"] == 1


def test_extra_ingredient_counts_as_invention():
    case = CASES["syn-04-no-quantities"]
    out = gold_to_output(case, D)
    out["ingredients"].append({"name_he": "גבינה בולגרית", "ingredient_id": None, "quantity": None, "unit": None,
                               "importance": "secondary", "provenance": "caption", "conflict_values": None, "note": None})
    r = score_case(case, out, D)
    assert r["invented_ingredients"] == 1 and r["precision"] < 1


def test_alt_id_accepted():
    case = CASES["syn-13-mixed-english"]
    out = copy.deepcopy(gold_to_output(case, D))
    out["ingredients"][0].update(ingredient_id="pasta", name_he="פסטה")
    assert score_case(case, out, D)["recall"] == 1


def test_extract_json_from_messy_reply():
    assert extract_json('<think>hmm {not json}</think>\n```json\n{"a": {"b": 1}}\n```') == {"a": {"b": 1}}
    assert extract_json("no json here") is None
