import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Sidebar } from "./sidebar";

afterEach(() => {
  cleanup();
});

describe("primary navigation", () => {
  it("exposes the active section and its route accessibly", () => {
    render(<Sidebar current={{ name: "audit" }} />);

    const navigation = screen.getByRole("navigation", { name: "Primary" });
    const auditLink = within(navigation).getByRole("link", { name: "Audit log" });

    expect(auditLink.getAttribute("aria-current")).toBe("page");
    expect(within(navigation).getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBeNull();
  });

  it("keeps nested detail pages in the correct navigation section", () => {
    render(<Sidebar current={{ name: "agent-detail", id: "agent-42" }} />);

    expect(screen.getByRole("link", { name: "Agents" }).getAttribute("aria-current")).toBe("page");
  });
});
