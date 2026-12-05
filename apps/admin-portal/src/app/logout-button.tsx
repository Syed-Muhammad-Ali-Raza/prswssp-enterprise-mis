"use client";

import { logout } from "@prswssp/auth/client";
import { Button } from "@prswssp/ui";
import { useState } from "react";

export function LogoutButton() {
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    try {
      await logout();
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? "Signing out..." : "Sign out"}
    </Button>
  );
}
