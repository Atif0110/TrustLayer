from types import SimpleNamespace
from uuid import uuid4

import pytest

from trustlayer.audit.service import list_audit_events
from trustlayer.auth.dependencies import OrganizationPrincipal
from trustlayer.auth.rate_limit import LimitRule, SlidingWindowRateLimiter
from trustlayer.authorization.service import check_authorization
from trustlayer.config import Settings
from trustlayer.models.agent import AgentStatus
from trustlayer.models.audit import AuditLog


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
        TRUSTLAYER_JWT_SECRET="production-test-secret-with-more-than-32-chars",
        TRUSTLAYER_ENV="production",
    )
    assert development.cookie_secure is False
    assert production.cookie_secure is True
    with pytest.raises(ValueError, match="must be true in production"):
        Settings(
            _env_file=None,
            TRUSTLAYER_JWT_SECRET="production-test-secret-with-more-than-32-chars",
            TRUSTLAYER_ENV="production",
            TRUSTLAYER_COOKIE_SECURE=False,
        )


def test_production_requires_a_long_jwt_secret() -> None:
    with pytest.raises(ValueError, match="at least 32 characters in production"):
        Settings(
            _env_file=None,
            TRUSTLAYER_JWT_SECRET="too-short",
            TRUSTLAYER_ENV="production",
        )


def test_production_rejects_the_environment_example_secret() -> None:
    with pytest.raises(ValueError, match="non-placeholder secret"):
        Settings(
            _env_file=None,
            TRUSTLAYER_JWT_SECRET="replace-with-a-random-secret-of-at-least-32-characters",
            TRUSTLAYER_ENV="production",
        )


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


@pytest.mark.asyncio
async def test_authorization_audit_records_the_authenticated_actor() -> None:
    organization_id = uuid4()
    agent_id = uuid4()
    user_id = str(uuid4())
    agent = SimpleNamespace(id=agent_id, status=AgentStatus.active)
    policy = SimpleNamespace(
        id=uuid4(),
        version=1,
        rules=[{"if": {"action": "record.read"}, "then": "ALLOW"}],
    )

    class Session:
        def __init__(self) -> None:
            self.query_count = 0
            self.added = []

        async def scalar(self, _statement):
            self.query_count += 1
            return agent if self.query_count == 1 else policy

        def add(self, item):
            self.added.append(item)

        async def flush(self):
            return None

        async def commit(self):
            return None

    session = Session()
    principal = OrganizationPrincipal(
        organization_id=organization_id,
        actor_id=user_id,
        actor_type="user",
    )

    await check_authorization(
        principal=principal,
        agent_id=str(agent_id),
        action="record.read",
        resource="record_1",
        context={},
        session=session,
    )

    audit_event = next(item for item in session.added if isinstance(item, AuditLog))
    assert audit_event.actor_type == "user"
    assert audit_event.actor_id == user_id
