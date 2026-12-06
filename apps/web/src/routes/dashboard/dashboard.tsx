import { useState, type ReactElement } from "react";

import { api } from "../../api/client";
import { useAsync } from "../../hooks/use-async";
import { navigate } from "../../lib/router";
import { formatTimestamp } from "../../lib/format";
import { DecisionBadge } from "../../components/decision-badge/decision-badge";
import { Button } from "../../components/primitives/button";
import { Card } from "../../components/primitives/card";
import { EmptyState, ErrorState, LoadingState } from "../../components/states/screen-states";
import { AuthorizationSimulator } from "./authorization-simulator";

type DashboardData = {
  agents: Awaited<ReturnType<typeof api.listAgents>>;
  policies: Awaited<ReturnType<typeof api.listPolicies>>;
  approvals: Awaited<ReturnType<typeof api.listApprovals>>;
  audit: Awaited<ReturnType<typeof api.listAuditEvents>>;
};

async function loadDashboardData(): Promise<DashboardData> {
  const [agents, policies, approvals, audit] = await Promise.all([
    api.listAgents(),
    api.listPolicies(),
    api.listApprovals(),
    api.listAuditEvents(),
  ]);
  return { agents, policies, approvals, audit };
}

export function DashboardPage(): ReactElement {
  const { state, reload } = useAsync(loadDashboardData, []);
  const [refreshedData, setRefreshedData] = useState<DashboardData | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  async function refreshAfterCheck(): Promise<void> {
    try {
      const data = await loadDashboardData();
      setRefreshedData(data);
      setRefreshError(null);
    } catch {
      setRefreshError("The authorization result was recorded, but dashboard totals could not be refreshed. Reload the page to retry.");
    }
  }

  if (state.status === "loading") {
    return <LoadingState label="Loading overview" />;
  }
  if (state.status === "error") {
    return <ErrorState message={state.message} onRetry={reload} />;
  }

  const { agents, policies, approvals, audit } = refreshedData ?? state.data;
  const latest = audit.slice(0, 8);

  return (
    <div className="stack">
      <div className="dashboard-intro">
        <div>
          <p className="eyebrow">Policy control plane</p>
          <h2>Default deny. Decisions you can inspect.</h2>
        </div>
        <span className="system-note">FIRST MATCH · APPEND-ONLY AUDIT</span>
      </div>

      <div className="stat-row">
        <button className="stat" type="button" onClick={() => navigate("/agents")}>
          <span className="stat__label">Agents</span>
          <span className="stat__value">{agents.length}</span>
        </button>
        <button className="stat" type="button" onClick={() => navigate("/policies")}>
          <span className="stat__label">Policies</span>
          <span className="stat__value">{policies.length}</span>
        </button>
        <button className="stat" type="button" onClick={() => navigate("/approvals")}>
          <span className="stat__label">Pending approvals</span>
          <span className="stat__value">{approvals.length}</span>
        </button>
        <button className="stat" type="button" onClick={() => navigate("/audit")}>
          <span className="stat__label">Audit events</span>
          <span className="stat__value">{audit.length}</span>
        </button>
      </div>

      <div className="dashboard-grid">
        <AuthorizationSimulator agents={agents} onChecked={() => void refreshAfterCheck()} />
        <div className="stack">
          <Card
            title={`Human approval queue · ${approvals.length} pending`}
            actions={<Button variant="ghost" onClick={() => navigate("/approvals")}>Open queue</Button>}
          >
            {approvals.length === 0 ? (
              <EmptyState title="Queue clear" detail="Requests that require a person will appear here." />
            ) : (
              <ul className="approval-list">
                {approvals.slice(0, 5).map((approval) => (
                  <li key={approval.id}>
                    <div><strong>{approval.action}</strong><span className="mono">{approval.resource}</span></div>
                    <time>{formatTimestamp(approval.expires_at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Latest audit events" actions={<Button variant="ghost" onClick={() => navigate("/audit")}>View log</Button>}>
            {latest.length === 0 ? (
              <EmptyState title="No audit events yet" detail="Authorization checks will appear here." />
            ) : (
              <ul className="event-list">
                {latest.map((event) => (
                  <li key={`${event.request_id}-${event.created_at}-${event.action}`}>
                    <code title={event.request_id}>{event.request_id.slice(0, 8)}</code>
                    <DecisionBadge decision={event.decision} />
                    <span>{event.action}</span>
                    <time>{formatTimestamp(event.created_at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {refreshError !== null ? <p className="field__error" role="status">{refreshError}</p> : null}

      <Card title="Machine credentials">
        <p className="hint">Agent keys are scoped per agent. Open an agent detail page to rotate or revoke a key; raw values are shown only once when issued.</p>
      </Card>
    </div>
  );
}
