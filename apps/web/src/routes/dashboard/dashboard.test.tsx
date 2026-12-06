import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DashboardPage } from "./dashboard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe("dashboard authorization flow", () => {
  it("keeps the decision visible while refreshing approvals and audit events", async () => {
    let authorizationRecorded = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/v1/agents")) {
        return new Response(JSON.stringify([{
          id: "agent-1",
          name: "Billing assistant",
          status: "active",
          created_at: "2026-01-01T00:00:00Z",
        }]), { status: 200 });
      }
      if (url.endsWith("/v1/policies")) return new Response("[]", { status: 200 });
      if (url.endsWith("/v1/approvals")) {
        const approvals = authorizationRecorded ? [{
          id: "approval-1",
          request_id: "request-1",
          action: "refund.create",
          resource: "refund_50",
          status: "pending",
          expires_at: "2026-01-01T01:00:00Z",
        }] : [];
        return new Response(JSON.stringify(approvals), { status: 200 });
      }
      if (url.endsWith("/v1/audit-events")) {
        const events = authorizationRecorded ? [{
          request_id: "request-1",
          created_at: "2026-01-01T00:00:00Z",
          action: "refund.create",
          decision: "REQUIRE_APPROVAL",
        }] : [];
        return new Response(JSON.stringify(events), { status: 200 });
      }
      if (url.endsWith("/v1/authorization/check")) {
        authorizationRecorded = true;
        return new Response(JSON.stringify({
          decision: "REQUIRE_APPROVAL",
          reason: "matched policy rule",
          policy_version: 3,
          request_id: "request-1",
          approval_request_id: "approval-1",
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ detail: "Unexpected request" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<DashboardPage />);
    fireEvent.submit((await screen.findByRole("button", { name: "Evaluate authorization" })).closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(screen.getAllByText("REQUIRE_APPROVAL")).toHaveLength(2);
      expect(screen.getByText("Human approval queue · 1 pending")).toBeTruthy();
      expect(screen.getByText("request-")).toBeTruthy();
    });
  });
});
