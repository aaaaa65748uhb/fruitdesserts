"""Hebrew text normalisation, ingredient lookup and unit conversion."""
from __future__ import annotations

import json
import re
from pathlib import Path

NIQQUD = re.compile(r"[\u0591-\u05C7]")
QUOTES = str.maketrans({"\u05F3": "'", "\u2019": "'", "\u2018": "'", "`": "'", "\u05F4": '"', "\u201C": '"', "\u201D": '"'})
NON_WORD = re.compile(r"[^\w\u0590-\u05FF' ]+")
DIGITS = re.compile(r"[\d.,/%]+")
SPACES = re.compile(r"\s+")
PREFIXES = "הובלמשכ"


def norm(text: str | None) -> str:
    """Lower-case, strip niqqud, unify quote marks, drop punctuation and extra spaces."""
    if not text:
        return ""
    t = NIQQUD.sub("", text).translate(QUOTES).lower()
    t = t.replace('"', "")
    t = NON_WORD.sub(" ", t)
    return SPACES.sub(" ", t).strip()


class Dictionary:
    """The Hebrew ingredient dictionary in data/ingredients_he.json."""

    def __init__(self, path: str | Path):
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        self.items = {it["id"]: it for it in data["items"]}
        self.names: dict[str, str] = {}
        for it in data["items"]:
            for name in [it["he"], *it.get("syn", [])]:
                key = norm(name)
                if key and key not in self.names:
                    self.names[key] = it["id"]
        # longest names first, so "בצל סגול" wins over "בצל"
        self.by_length = sorted(self.names, key=len, reverse=True)

    def is_staple(self, ing_id: str | None) -> bool:
        return bool(ing_id and self.items.get(ing_id, {}).get("staple"))

    def he(self, ing_id: str) -> str:
        return self.items[ing_id]["he"]

    def lookup(self, name: str | None) -> str | None:
        """Map a Hebrew (or English) ingredient name to a dictionary id, or None."""
        n = norm(name)
        if not n:
            return None
        candidates = [n, SPACES.sub(" ", DIGITS.sub(" ", n)).strip()]
        words = candidates[-1].split()
        if words and len(words[0]) > 2 and words[0][0] in PREFIXES:
            candidates.append(" ".join([words[0][1:], *words[1:]]))
        for c in candidates:
            if c in self.names:
                return self.names[c]
        for c in candidates:
            padded = f" {c} "
            for key in self.by_length:
                if f" {key} " in padded:
                    return self.names[key]
        return None

    def prompt_list(self) -> str:
        return "\n".join(f"{i}: {it['he']}" for i, it in self.items.items())


VOLUME_ML = {"ml": 1, "l": 1000, "cup": 240, "tbsp": 15, "tsp": 5}
MASS_G = {"g": 1, "kg": 1000}


def to_base(q: float | None, unit: str | None) -> tuple[float | None, str | None]:
    """Convert to grams or millilitres where possible; other units pass through."""
    if q is None:
        return None, unit
    if unit in MASS_G:
        return q * MASS_G[unit], "g"
    if unit in VOLUME_ML:
        return q * VOLUME_ML[unit], "ml"
    if unit in (None, "unit"):
        return q, "unit"
    return q, unit


def same_quantity(exp_q, exp_u, out_q, out_u, exp_max=None) -> bool:
    """True if the output quantity matches the expected one (2% tolerance, 10% across volume units)."""
    if out_q is None:
        return False
    eq, eu = to_base(exp_q, exp_u)
    oq, ou = to_base(out_q, out_u)
    if eu != ou:
        return False
    tol = 0.10 if (exp_u in VOLUME_ML and out_u in VOLUME_ML and exp_u != out_u) else 0.02
    if exp_max is not None:
        hi, _ = to_base(exp_max, exp_u)
        return eq * (1 - tol) <= oq <= hi * (1 + tol)
    return abs(oq - eq) <= tol * max(abs(eq), 1e-9)
