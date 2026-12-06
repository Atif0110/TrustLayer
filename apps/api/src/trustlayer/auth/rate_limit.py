from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from threading import Lock
from time import monotonic


@dataclass(frozen=True)
class LimitRule:
    max_attempts: int
    window_seconds: int


class SlidingWindowRateLimiter:
    _max_buckets = 10_000
    _stale_after_seconds = 60 * 60

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = {}
        self._lock = Lock()

    def allow(self, key: str, rule: LimitRule) -> bool:
        now = monotonic()
        cutoff = now - rule.window_seconds
        with self._lock:
            if key not in self._buckets and len(self._buckets) >= self._max_buckets:
                stale_before = now - self._stale_after_seconds
                self._buckets = {
                    bucket_key: timestamps
                    for bucket_key, timestamps in self._buckets.items()
                    if timestamps and timestamps[-1] >= stale_before
                }
                if len(self._buckets) >= self._max_buckets:
                    return False
            bucket = self._buckets.setdefault(key, deque())
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= rule.max_attempts:
                return False
            bucket.append(now)
            return True


limiter = SlidingWindowRateLimiter()


SIGNUP_IP_RULE = LimitRule(max_attempts=10, window_seconds=10 * 60)
SIGNUP_EMAIL_RULE = LimitRule(max_attempts=5, window_seconds=10 * 60)
LOGIN_IP_RULE = LimitRule(max_attempts=20, window_seconds=10 * 60)
LOGIN_EMAIL_RULE = LimitRule(max_attempts=10, window_seconds=10 * 60)
