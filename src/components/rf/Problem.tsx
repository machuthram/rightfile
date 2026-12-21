// What went wrong, in RightFile's words, with a way to try again.
import { AlertTriangle } from 'lucide-react';

export function Problem({ error, retry }: { error: Error; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline-strong bg-surface-1 p-4 text-sm">
      <AlertTriangle className="size-4 shrink-0 text-ink-muted" />
      <p className="min-w-0 flex-1 text-ink-muted">{error.message}</p>
      {retry && <button type="button" className="btn-secondary" onClick={retry}>Try again</button>}
    </div>
  );
}
