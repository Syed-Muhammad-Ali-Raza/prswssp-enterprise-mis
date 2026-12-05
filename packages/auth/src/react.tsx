"use client";

import type { SessionContext } from "@prswssp/shared-types";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface SessionContextValue {
  session: SessionContext | null;
  setSession: (session: SessionContext | null) => void;
  can: (permission: string) => boolean;
}

const SessionReactContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({
  children,
  initialSession = null,
}: {
  children: ReactNode;
  initialSession?: SessionContext | null;
}) {
  const [session, setSession] = useState<SessionContext | null>(initialSession);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      setSession,
      can: (permission) => session?.permissions.includes(permission) ?? false,
    }),
    [session],
  );

  return <SessionReactContext.Provider value={value}>{children}</SessionReactContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionReactContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider.");
  }
  return context;
}

export function useCan(permission: string): boolean {
  const { can } = useSession();
  return can(permission);
}

export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { can } = useSession();
  return can(permission) ? children : fallback;
}
