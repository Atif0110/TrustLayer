import { type FormEvent, type ReactElement, useState } from "react";

import { api } from "../../api/client";
import type { Agent, AuthorizationCheckResponse } from "../../api/types";
import { Button } from "../../components/primitives/button";
import { Card } from "../../components/primitives/card";
import { DecisionBadge } from "../../components/decision-badge/decision-badge";
import { Input } from "../../components/primitives/input";

type AuthorizationSimulatorProps = {
  agents: Agent[];
  onChecked: () => void;
};

export function AuthorizationSimulator({ agents, onChecked }: AuthorizationSimulatorProps): ReactElement {
  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const [action, setAction] = useState("refund.create");
  const [resource, setResource] = useState("refund_50");
  const [amount, setAmount] = useState("50");
  const [result, setResult] = useState<AuthorizationCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!agentId || !action.trim() || !resource.trim()) return;

    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const response = await api.checkAuthorization({
        agent_id: agentId,
        action: action.trim(),
        resource: resource.trim(),
        context: { amount: Number(amount), currency: "USD" },
      });
      setResult(response);
      onChecked();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The authorization check could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card title="Authorization simulator">
      {agents.length === 0 ? (
        <div className="state">
          <p className="state__title">Create an agent to run a check.</p>
          <p className="state__detail">The simulator uses an agent from this organization and writes each decision to the audit log.</p>
        </div>
      ) : (
        <form className="form" onSubmit={(event) => void onSubmit(event)}>
          <label className="field" htmlFor="authorization-agent">
            <span className="field__label">Agent identity</span>
            <select
              id="authorization-agent"
              className="input"
              value={agentId}
              onChange={(event) => setAgentId(event.target.value)}
              required
            >
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>{agent.name} · {agent.status}</option>
              ))}
            </select>
          </label>
          <Input
            label="Requested action"
            name="authorization-action"
            value={action}
            maxLength={200}
            required
            onChange={(event) => setAction(event.target.value)}
          />
          <Input
            label="Resource"
            name="authorization-resource"
            value={resource}
            maxLength={500}
            required
            onChange={(event) => setResource(event.target.value)}
          />
          <Input
            label="Amount · USD"
            name="authorization-amount"
            type="number"
            min={0}
            step="any"
            value={amount}
            required
            onChange={(event) => setAmount(event.target.value)}
          />
          <p className="hint">The check uses the active policy, records an audit event, and may create a pending approval.</p>
          {error !== null ? <p className="field__error" role="alert">{error}</p> : null}
          <Button type="submit" disabled={submitting || !agentId || amount === ""}>
            {submitting ? "Checking policy…" : "Evaluate authorization"}
          </Button>
          {result !== null ? (
            <section className={`authorization-result authorization-result--${result.decision.toLowerCase()}`} aria-live="polite">
              <div className="authorization-result__head">
                <span>Decision</span>
                <DecisionBadge decision={result.decision} />
              </div>
              <p>{result.reason}</p>
              <dl className="authorization-result__meta">
                <div><dt>Policy version</dt><dd>{result.policy_version}</dd></div>
                <div><dt>Request ID</dt><dd className="mono">{result.request_id}</dd></div>
                {result.approval_request_id !== null ? (
                  <div><dt>Approval request</dt><dd className="mono">{result.approval_request_id}</dd></div>
                ) : null}
              </dl>
            </section>
          ) : null}
        </form>
      )}
    </Card>
  );
}
