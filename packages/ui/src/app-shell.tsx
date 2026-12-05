import { cn } from "@prswssp/utilities";
import type { ReactNode } from "react";

export interface NavItem {
  label: string;
  href: string;
  description?: string;
}

export interface AppShellProps {
  appName: string;
  appKey: string;
  navItems?: NavItem[];
  activeHref?: string;
  children: ReactNode;
}

export function AppShell({
  appName,
  appKey,
  navItems = [{ label: "Dashboard", href: "/" }],
  activeHref = "/",
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <a href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              P
            </span>
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-sm font-semibold">PRSWSSP</span>
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Enterprise MIS
              </span>
            </span>
          </a>
          <div className="hidden h-8 w-px bg-border sm:block" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{appName}</p>
            <p className="truncate text-[11px] uppercase tracking-wider text-muted-foreground">
              {appKey} application
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline">
              Phase 1 foundation
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
              PS
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-8 sm:px-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav aria-label="Application navigation" className="space-y-1">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace
            </p>
            {navItems.map((item) => {
              const active = item.href === activeHref;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <span className="block">{item.label}</span>
                  {item.description ? (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {item.description}
                    </span>
                  ) : null}
                </a>
              );
            })}
          </nav>

          <div className="mt-8 rounded-lg border bg-card p-4">
            <p className="text-xs font-semibold">Shared platform</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Identity, data, reporting, and audit are centralized. Authentication is enabled in
              Phase 2.
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <footer className="border-t bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Punjab Rural Sustainable Water Supply and Sanitation Project</p>
          <p>Central administration, shared identity, domain applications.</p>
        </div>
      </footer>
    </div>
  );
}
