import { cn } from "@prswssp/utilities";

export function Pagination({
  page,
  totalPages,
  basePath,
  className,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  className?: string;
}) {
  if (totalPages <= 1) return null;
  const separator = basePath.includes("?") ? "&" : "?";
  const previous = Math.max(1, page - 1);
  const next = Math.min(totalPages, page + 1);

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center justify-between gap-3 text-sm", className)}
    >
      <p className="text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <a
          href={`${basePath}${separator}page=${previous}`}
          aria-disabled={page <= 1}
          className={cn(
            "rounded-md border px-3 py-1.5",
            page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-accent",
          )}
        >
          Previous
        </a>
        <a
          href={`${basePath}${separator}page=${next}`}
          aria-disabled={page >= totalPages}
          className={cn(
            "rounded-md border px-3 py-1.5",
            page >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-accent",
          )}
        >
          Next
        </a>
      </div>
    </nav>
  );
}
