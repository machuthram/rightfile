// A file name taken apart, each part labelled with what it says, and the parts that match this device marked.
import { Check } from 'lucide-react';
import { decode } from '@/lib/match.js';
import { and } from '@/lib/format';
import { useDevice } from '@/state';
import { cn } from '@/lib/utils';

type Part = { text: string; label?: string; role?: string; os?: string; arch?: string };

export function Decoder({ name, className }: { name: string; className?: string }) {
  const { device } = useDevice();
  const chip = (a?: string) => a === device.arch || a === 'any';
  const ok = (p: Part) => ((p.role === 'os' || p.role === 'kind') && p.os === device.os && (!p.arch || chip(p.arch))) || (p.role === 'arch' && chip(p.arch));
  const parts: Part[] = decode(name);
  let n = 0;
  return (
    <figure className={cn('decoder', className)}>
      <div className="flex flex-wrap items-start gap-x-1.5 gap-y-2.5 font-mono text-[13px] leading-6" aria-hidden="true" translate="no">
        {parts.map((p, i) => !p.label
          ? <span key={i} className="px-px text-ink-subtle">{p.text}</span>
          : (
            <span key={i} className={cn('decoder-part flex flex-col items-start', ok(p) && 'is-match')} style={{ '--i': n++ } as React.CSSProperties}>
              <span className={cn('rounded-[5px] border px-1.5', ok(p) ? 'border-match/45 bg-match/10 text-match' : 'border-hairline-strong bg-surface-2 text-ink')}>{p.text}</span>
              <span className={cn('mt-1 flex items-center gap-1 whitespace-nowrap font-sans text-[11px] leading-4', ok(p) ? 'text-match' : 'text-ink-subtle')}>
                {ok(p) && <Check className="size-3" strokeWidth={2.5} />}{p.label.replace(/-/g, '‑')}
              </span>
            </span>
          ))}
      </div>
      <figcaption className="sr-only">
        How the file name {name} reads: {and(parts.filter(p => p.label && p.role !== 'name').map(p => `${p.text} means ${p.label}${ok(p) ? ' (matches yours)' : ''}`))}.
      </figcaption>
    </figure>
  );
}
