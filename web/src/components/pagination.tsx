import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** Offset paging over a known total.
 *
 * The range is spelled out ("26–50 of 1,517") rather than only a page number,
 * because the useful question here is how far through the list you are.
 */
export function Pagination({
  total,
  limit,
  offset,
  onChange,
  unit = 'result',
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
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 pt-1"
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        {total === 0 ? (
          `No ${unit}s`
        ) : (
          <>
            <span className="font-medium text-foreground">
              {first.toLocaleString()}–{last.toLocaleString()}
            </span>{' '}
            of {total.toLocaleString()} {unit}
            {total === 1 ? '' : 's'}
          </>
        )}
      </p>

      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={offset === 0}
            onClick={() => onChange(Math.max(0, offset - limit))}
          >
            <ChevronLeft /> Previous
          </Button>
          <span className="text-sm text-muted-foreground tabular-nums">
            {page} / {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={last >= total}
            onClick={() => onChange(offset + limit)}
          >
            Next <ChevronRight />
          </Button>
        </div>
      )}
    </nav>
  );
}
