"""Lớp bọc LLM.

- Gemini là model chính, Groq làm Judge độc lập và dự phòng khi hết quota.
- Hai hạng model cho mỗi provider: "main" (agent chính) và "light" (việc đơn giản: GTM, phiếu bầu).
  Quota free tier tính theo từng model, nên chia hạng = cộng dồn quota.
- Giới hạn tốc độ theo từng model (RPM + số lượt chạy song song) để không vượt free tier.
- Cache kết quả ra đĩa: chạy lại cùng một input (ví dụ khi demo, hoặc bấm "Chạy lại" sau lỗi) không tốn lượt gọi nào.
  Lượt gọi cần lấy mẫu ngẫu nhiên (chấm lại nhiều lần) truyền `salt` để không bị cache trả về cùng một kết quả.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import threading
import time
from collections import deque
from pathlib import Path
from typing import Any, Literal, TypeVar

from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)
MOCK = os.getenv("MOCK_LLM", "false").lower() == "true"
CACHE_ON = os.getenv("LLM_CACHE", "true").lower() == "true"
CACHE_DIR = Path(os.getenv("LLM_CACHE_DIR", Path(__file__).resolve().parent.parent / ".cache" / "llm"))

Provider = Literal["gemini", "groq"]
Tier = Literal["main", "light"]

_DEFAULT_MODELS = {
    ("gemini", "main"): "gemini-3.5-flash-lite",
    ("gemini", "light"): "gemini-3.1-flash-lite",
    ("groq", "main"): "openai/gpt-oss-120b",
    ("groq", "light"): "openai/gpt-oss-20b",
}


def _model(provider: Provider, tier: Tier = "main") -> str:
    base = os.getenv("GEMINI_MODEL" if provider == "gemini" else "GROQ_MODEL") or _DEFAULT_MODELS[(provider, "main")]
    if tier == "light":
        return os.getenv("GEMINI_MODEL_LIGHT" if provider == "gemini" else "GROQ_MODEL_LIGHT") or _DEFAULT_MODELS[(provider, "light")]
    return base


def models_in_use() -> dict[str, str]:
    return {f"{p}_{t}": _model(p, t) for p, t in _DEFAULT_MODELS}  # type: ignore[arg-type]


def _client(provider: Provider, tier: Tier):
    if provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(model=_model("gemini", tier), temperature=0.3, max_retries=0)
    from langchain_groq import ChatGroq

    return ChatGroq(model=_model("groq", tier), temperature=0.2, max_retries=0)


def _has_key(provider: Provider) -> bool:
    return bool(os.getenv("GOOGLE_API_KEY" if provider == "gemini" else "GROQ_API_KEY"))


# ───────── Giới hạn tốc độ theo provider ─────────
class _Limiter:
    """Tối đa `rpm` lượt gọi trong 60 giây và `concurrency` lượt chạy cùng lúc."""

    def __init__(self, rpm: int, concurrency: int):
        self.rpm = max(1, rpm)
        self.sem = threading.Semaphore(max(1, concurrency))
        self.calls: deque[float] = deque()
        self.lock = threading.Lock()
        self.cooldown_until = 0.0

    def acquire(self):
        self.sem.acquire()
        while True:
            with self.lock:
                now = time.time()
                while self.calls and now - self.calls[0] > 60:
                    self.calls.popleft()
                wait = max(self.cooldown_until - now, 0)
                if len(self.calls) >= self.rpm:
                    wait = max(wait, 60 - (now - self.calls[0]) + 0.1)
                if wait <= 0:
                    self.calls.append(now)
                    return
            time.sleep(min(wait, 5))

    def release(self):
        self.sem.release()

    def penalize(self, seconds: float):
        with self.lock:
            self.cooldown_until = max(self.cooldown_until, time.time() + seconds)


# Quota free tier tính theo từng model → mỗi model một limiter, dùng RPM/concurrency của provider
_LIMITS: dict[str, _Limiter] = {}
_limits_lock = threading.Lock()


def _limiter(provider: Provider, model: str) -> _Limiter:
    with _limits_lock:
        if model not in _LIMITS:
            p = provider.upper()
            _LIMITS[model] = _Limiter(int(os.getenv(f"{p}_RPM", "10" if provider == "gemini" else "20")), int(os.getenv(f"{p}_CONCURRENCY", "2")))
        return _LIMITS[model]


# Model hết quota ngày → bỏ qua trong 15 phút, không tốn thêm lượt gọi thất bại
_dead_until: dict[str, float] = {}

STATS = {"calls": 0, "cache_hits": 0, "retries": 0}
_stats_lock = threading.Lock()


def _bump(k: str):
    with _stats_lock:
        STATS[k] += 1


def _retry_after(msg: str) -> float | None:
    """Đọc thời gian chờ provider gợi ý ('retry in 23s', 'retryDelay': '23s', 'try again in 1m2s')."""
    m = re.search(r"(?:retry(?:Delay)?['\"]?\s*[:=]?\s*['\"]?|try again in |retry in )(\d+(?:\.\d+)?)\s*s", msg, re.I)
    if m:
        return float(m.group(1))
    m = re.search(r"try again in (\d+)m(\d+(?:\.\d+)?)s", msg, re.I)
    if m:
        return int(m.group(1)) * 60 + float(m.group(2))
    return None


# ───────── Cache ─────────
def _cache_key(schema: type[BaseModel], system: str, user: str, role: str, tier: str, salt: str | None) -> str:
    raw = json.dumps(
        {"schema": schema.__name__, "fields": list(schema.model_fields), "system": system, "user": user, "role": role, "tier": tier, "salt": salt},
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(raw.encode()).hexdigest()


def _cache_get(key: str, schema: type[T]) -> T | None:
    if not CACHE_ON:
        return None
    f = CACHE_DIR / f"{key}.json"
    if f.exists():
        try:
            return schema.model_validate_json(f.read_text(encoding="utf-8"))
        except Exception:
            return None
    return None


def _cache_put(key: str, out: BaseModel):
    if not CACHE_ON:
        return
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    (CACHE_DIR / f"{key}.json").write_text(out.model_dump_json(), encoding="utf-8")


def structured(
    schema: type[T],
    system: str,
    user: str,
    *,
    role: str = "worker",
    prefer: Provider | None = None,
    tier: Tier = "main",
    mock: T | None = None,
    cache: bool = True,
    salt: str | None = None,
) -> tuple[T, int, int]:
    """Gọi LLM và ép output theo Pydantic schema. Trả về (kết quả, thời gian ms, tokens ước lượng).

    role="judge": ưu tiên Groq để Judge khác provider với các agent sinh nội dung.
    prefer: provider ưu tiên (dùng để chia tải các agent chạy song song sang 2 provider).
    tier: "light" cho việc đơn giản → model nhẹ, quota riêng.
    salt: phân biệt các lượt lấy mẫu có cùng prompt (ví dụ lần chấm thứ 2, 3) trong cache.
    """
    t0 = time.time()
    if MOCK:
        assert mock is not None, "MOCK_LLM=true nhưng agent không cung cấp mock"
        return mock, int((time.time() - t0) * 1000) + 5, 0

    key = _cache_key(schema, system, user, role, tier, salt)
    if cache:
        hit = _cache_get(key, schema)
        if hit is not None:
            _bump("cache_hits")
            return hit, int((time.time() - t0) * 1000), 0

    first: Provider = "groq" if role == "judge" else (prefer or "gemini")
    order: list[Provider] = [first, "gemini" if first == "groq" else "groq"]
    providers = [p for p in order if _has_key(p)]
    alive = [p for p in providers if _dead_until.get(_model(p, tier), 0) < time.time()]
    providers = alive or providers
    if not providers:
        raise RuntimeError("Chưa cấu hình GOOGLE_API_KEY hoặc GROQ_API_KEY trong backend/.env")

    errors: list[str] = []
    for prov in providers:
        model = _model(prov, tier)
        last_err: Exception | None = None
        for attempt in range(3):
            lim = _limiter(prov, model)
            lim.acquire()
            try:
                _bump("calls")
                out = _client(prov, tier).with_structured_output(schema).invoke([("system", system), ("human", user)])
                if out is None:
                    raise ValueError("LLM không trả về output đúng schema")
                tokens = (len(system) + len(user) + len(out.model_dump_json())) // 4
                if cache:
                    _cache_put(key, out)
                return out, int((time.time() - t0) * 1000), tokens
            except Exception as e:
                last_err = e
                msg = str(e)
                low = msg.lower()
                if any(k in low for k in ("429", "rate", "quota", "resource_exhausted", "503", "overloaded", "unavailable")):
                    wait = _retry_after(msg) or 10 * (attempt + 1)
                    if "per day" in low or "perday" in low or "daily" in low:
                        _dead_until[model] = time.time() + 900
                        break  # hết quota ngày → chuyển provider luôn, chờ cũng vô ích
                    lim.penalize(wait)
                    _bump("retries")
                    if attempt < 2 and wait <= 60:
                        continue
                break  # lỗi khác (sai schema, sai model…) → chuyển provider
            finally:
                lim.release()
        errors.append(f"{prov} ({model}): {last_err}")
    raise RuntimeError("Tất cả LLM provider đều lỗi — " + " | ".join(errors))


def brief_text(brief: dict[str, Any]) -> str:
    return json.dumps(brief, ensure_ascii=False, indent=2)
