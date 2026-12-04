import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

/** Offset paging over a known total.
 *
 * The range is spelled out ("26–50 of 1,517") rather than only a page number,
 * because the useful question here is how far through the list you are.
 */
export function PagePagination({
  total,
  limit,
  offset,
  onChange,
  unit = "result",
}: {
  total: number;
  limit: number;
  offset: number;
  onChange: (offset: number) => void;
  unit?: string;
}) {
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = total === 0 ? 0 : offset + 1;
  const last = Math.min(offset + limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground tabular-nums">
        {total === 0 ? (
          `No ${unit}s`
        ) : (
          <>
            <span className="font-medium text-foreground">
              {first.toLocaleString()}–{last.toLocaleString()}
            </span>{" "}
            of {total.toLocaleString()} {unit}
            {total === 1 ? "" : "s"}
          </>
        )}
      </p>

      {pages > 1 && (
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                aria-disabled={offset === 0}
                className={offset === 0 ? "pointer-events-none opacity-50" : undefined}
                onClick={() => onChange(Math.max(0, offset - limit))}
              />
            </PaginationItem>
            <PaginationItem>
              <span className="px-3 text-sm text-muted-foreground tabular-nums">
                {page} / {pages}
              </span>
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                aria-disabled={last >= total}
                className={last >= total ? "pointer-events-none opacity-50" : undefined}
                onClick={() => onChange(offset + limit)}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
