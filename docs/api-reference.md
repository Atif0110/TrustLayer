# API Reference

## `GET /health`

Returns service health for the API process.

## `POST /v1/auth/signup`

Creates an organization and owner account, then returns a bearer access token and sets a refresh cookie.

## `POST /v1/auth/login`

Verifies email/password credentials, returns a bearer access token, and rotates the refresh cookie. If the same email exists in multiple organizations, the caller must also provide the organization name.

## `POST /v1/auth/refresh`

Issues a new short-lived access token from the httpOnly refresh cookie.

## `POST /v1/auth/logout`

Clears the refresh cookie in this browser. Refresh tokens are stateless, so a token copied before logout remains valid until it expires; logout does not revoke it server-side.

Refresh cookies are `Secure` by default in production and non-Secure for local development. Production rejects an insecure cookie setting and placeholder or short JWT secrets.

## `POST /v1/agents`

Creates an organization-scoped agent owned by the authenticated user.

## `GET /v1/agents`

Lists agents for the authenticated user's organization.

## `GET /v1/agents/{agent_id}`

Fetches one agent that belongs to the authenticated user's organization.

## `GET /v1/agents/{agent_id}/keys`

Lists machine key metadata for one agent. Raw key material is never returned here.

## `POST /v1/agents/{agent_id}/keys/rotate`

Revokes any active keys for the agent, creates a new one, and returns the raw key exactly once.

## `POST /v1/agents/{agent_id}/keys/{key_id}/revoke`

Revokes one existing agent key without creating a replacement.

## `POST /v1/policies`

Creates a new active policy version for the authenticated user's organization.

Rules match an action and can optionally require an exact `resource` value or a numeric context threshold such as `amount_lte` or `amount_gt`. Rules are checked from top to bottom; the first match decides, and no match returns `DENY`.

## `GET /v1/policies`

Lists policy versions for the authenticated user's organization, newest first.

## `POST /v1/authorization/check`

Evaluates the active organization policy for an agent action and resource, persists the authorization request, optionally creates an approval request, and appends an audit log row in the same transaction. Audit actor fields identify whether the request used an agent key or a user access token.

## `GET /v1/approvals`

Lists pending approval requests for the authenticated user's organization. Expired requests are omitted, and decision handlers serialize concurrent decisions for the same request.

## `POST /v1/approvals/{approval_id}/approve`

Approves a pending request for the authenticated user's organization and appends an audit event. The path parameter must be a UUID.

## `POST /v1/approvals/{approval_id}/deny`

Deny a pending request for the authenticated user's organization and append an audit event. The path parameter must be a UUID.

## `GET /v1/audit-events`

Returns the newest append-only audit events for the authenticated user's organization. Use `?limit=100` to choose 1–500 events; the default is 100.
