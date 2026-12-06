from types import SimpleNamespace
from uuid import uuid4

import pytest

from trustlayer.audit.service import list_audit_events
from trustlayer.auth.rate_limit import LimitRule, SlidingWindowRateLimiter
from trustlayer.config import Settings


def test_rate_limiter_bounds_unique_keys() -> None:
    limiter = SlidingWindowRateLimiter()
    limiter._max_buckets = 1
    rule = LimitRule(max_attempts=10, window_seconds=60)

    assert limiter.allow("client-a", rule)
    assert not limiter.allow("client-b", rule)
    assert len(limiter._buckets) == 1


def test_refresh_cookie_defaults_match_environment() -> None:
    development = Settings(_env_file=None, TRUSTLAYER_JWT_SECRET="test-secret")
    production = Settings(
        _env_file=None,
        TRUSTLAYER_JWT_SECRET="test-secret",
        TRUSTLAYER_ENV="production",
    )
    explicitly_disabled = Settings(
        _env_file=None,
        TRUSTLAYER_JWT_SECRET="test-secret",
        TRUSTLAYER_ENV="production",
        TRUSTLAYER_COOKIE_SECURE=False,
    )
    assert development.cookie_secure is False
    assert production.cookie_secure is True
    assert explicitly_disabled.cookie_secure is False


@pytest.mark.asyncio
async def test_audit_service_applies_requested_limit() -> None:
    class Rows:
        def all(self):
            return []

    class Session:
        statement = None

        async def scalars(self, statement):
            self.statement = statement
            return Rows()

    session = Session()
    events = await list_audit_events(
        user=SimpleNamespace(organization_id=uuid4()), session=session, limit=7
    )
    assert events == []
    assert session.statement._limit_clause.value == 7


@pytest.mark.asyncio
async def test_audit_service_rejects_unbounded_limit_before_query() -> None:
    with pytest.raises(ValueError, match="between 1 and 500"):
        await list_audit_events(user=None, session=None, limit=501)
