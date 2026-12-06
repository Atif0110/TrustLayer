import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthorizationSimulator } from "./authorization-simulator";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe("authorization simulator", () => {
  it("submits a real policy check and explains the decision", async () => {
    const onChecked = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        decision: "REQUIRE_APPROVAL",
        reason: "matched policy rule",
        policy_version: 3,
        request_id: "request-1",
        approval_request_id: "approval-1",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AuthorizationSimulator agents={[{
      id: "agent-1",
      name: "Billing assistant",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
    }]} onChecked={onChecked} />);

    fireEvent.submit(screen.getByRole("button", { name: "Evaluate authorization" }).closest("form") as HTMLFormElement);

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText("REQUIRE_APPROVAL")).toBeTruthy();
      expect(onChecked).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/v1/authorization/check");
    expect(init.body).toBe(JSON.stringify({
      agent_id: "agent-1",
      action: "refund.create",
      resource: "refund_50",
      context: { amount: 50, currency: "USD" },
    }));
  });

  it("directs the user to create an agent when the organization has none", () => {
    render(<AuthorizationSimulator agents={[]} onChecked={vi.fn()} />);
    expect(screen.getByText("Create an agent to run a check.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Evaluate authorization" })).toBeNull();
  });
});
