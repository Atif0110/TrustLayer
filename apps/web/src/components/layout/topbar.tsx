import type { ReactElement } from "react";

import { Button } from "../primitives/button";

type TopbarProps = {
  title: string;
  email: string;
  onSignOut: () => void;
};

export function Topbar({ title, email, onSignOut }: TopbarProps): ReactElement {
  return (
    <header className="topbar">
      <div className="topbar__brand">
        <span className="topbar__mark" aria-hidden="true">TL</span>
        <span className="topbar__brand-copy">
          <strong>TrustLayer</strong>
          <small>Policy control plane</small>
        </span>
      </div>
      <div className="topbar__route">
        <span className="topbar__kicker">Authorization · Organization scope</span>
        <h1 className="topbar__title">{title}</h1>
      </div>
      <div className="topbar__meta">
        <span className="topbar__email">{email}</span>
        <Button variant="ghost" onClick={onSignOut}>
          Sign out
        </Button>
      </div>
    </header>
  );
}
