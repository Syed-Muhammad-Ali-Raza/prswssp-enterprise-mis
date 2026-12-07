"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { logout } from "@prswssp/auth/client";
import { Button } from "@prswssp/ui";

export function LogoutButton({ loginUrl }: { loginUrl: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onLogout() {
    setPending(true);
    try {
      await logout();
    } finally {
      router.push(loginUrl);
      router.refresh();
      setPending(false);
    }
  }

  return (
    <Button variant="outline" onClick={onLogout} disabled={pending}>
      {pending ? "Signing out..." : "Sign out"}
    </Button>
  );
}
