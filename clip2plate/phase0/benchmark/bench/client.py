"""Minimal OpenAI-compatible client for NVIDIA Build (integrate.api.nvidia.com).

The API key is never stored in code. In the Claude cloud session the network
proxy adds the saved key to requests for this host, so the placeholder below
is replaced on the way out. Elsewhere, set NVIDIA_API_KEY in the environment.
"""
from __future__ import annotations

import json
import os
import re
import time

import requests

BASE_URL = os.environ.get("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
PLACEHOLDER = "nvapi-placeholder-replaced-by-proxy"


def _headers() -> dict:
    key = os.environ.get("NVIDIA_API_KEY") or PLACEHOLDER
    return {"Authorization": f"Bearer {key}", "Accept": "application/json", "Content-Type": "application/json"}


def list_models() -> list[str]:
    r = requests.get(f"{BASE_URL}/models", headers=_headers(), timeout=60)
    r.raise_for_status()
    return sorted(m["id"] for m in r.json().get("data", []))


def chat(model: str, system: str, user: str, *, max_tokens: int = 4096, temperature: float = 0.1,
         extra_body: dict | None = None, retries: int = 4, timeout: int = 240) -> dict:
    """One chat completion. Returns text, reasoning, latency, usage and any error; never raises."""
    body = {"model": model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "max_tokens": max_tokens, "temperature": temperature, "stream": False}
    body.update(extra_body or {})
    delay = 5.0
    last = {}
    for attempt in range(1, retries + 1):
        t0 = time.monotonic()
        try:
            r = requests.post(f"{BASE_URL}/chat/completions", headers=_headers(), json=body, timeout=timeout)
            latency = time.monotonic() - t0
            if r.status_code == 200:
                data = r.json()
                msg = data["choices"][0]["message"]
                return {"text": msg.get("content") or "", "reasoning": msg.get("reasoning_content") or msg.get("reasoning") or "",
                        "latency_s": round(latency, 2), "usage": data.get("usage") or {}, "status": 200,
                        "finish_reason": data["choices"][0].get("finish_reason"), "error": None, "attempts": attempt}
            last = {"status": r.status_code, "error": r.text[:500], "latency_s": round(latency, 2)}
            if r.status_code not in (429, 500, 502, 503, 504):
                break
        except requests.RequestException as e:
            last = {"status": None, "error": f"{type(e).__name__}: {e}"[:500], "latency_s": round(time.monotonic() - t0, 2)}
        time.sleep(delay)
        delay *= 2
    return {"text": "", "reasoning": "", "usage": {}, "finish_reason": None, "attempts": attempt, **last}


THINK = re.compile(r"<think>.*?</think>", re.S)
FENCE = re.compile(r"```(?:json)?", re.I)


def extract_json(text: str) -> dict | None:
    """Pull the first complete JSON object out of a model reply."""
    if not text:
        return None
    t = FENCE.sub("", THINK.sub("", text)).strip()
    start = t.find("{")
    while start != -1:
        depth, in_str, esc = 0, False, False
        for i in range(start, len(t)):
            ch = t[i]
            if in_str:
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == '"':
                    in_str = False
            elif ch == '"':
                in_str = True
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    try:
                        obj = json.loads(t[start:i + 1])
                        if isinstance(obj, dict):
                            return obj
                    except json.JSONDecodeError:
                        pass
                    break
        start = t.find("{", start + 1)
    return None
