'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchPassage, findScripture, splitScripture, type Passage, type ScriptureRef } from '@/lib/scripture';

export function usePassage(ref: ScriptureRef | null) {
  const [state, setState] = useState<{ passage?: Passage; error?: string; loading: boolean }>({ loading: false });
  const key = ref?.label;
  useEffect(() => {
    if (!ref) return;
    let live = true;
    setState({ loading: true });
    fetchPassage(ref).then(
      (passage) => live && setState({ passage, loading: false }),
      (error: unknown) => live && setState({ loading: false, error: error instanceof Error ? error.message : 'The passage could not be loaded.' }),
    );
    return () => {
      live = false;
    };
    // The label identifies the reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/** The verses of one reference, with numbers, as the app shows them. */
export function PassageBody({ scripture, className }: { scripture: ScriptureRef; className?: string }) {
  const { passage, error, loading } = usePassage(scripture);
  if (loading) {
    return (
      <p className={cn('flex items-center gap-2 text-[13px] text-muted-foreground', className)}>
        <Loader2 className="size-4 animate-spin" /> Loading {scripture.label}…
      </p>
    );
  }
  if (error) return <p className={cn('text-[13px] text-destructive', className)}>{error}</p>;
  if (!passage) return null;
  return (
    <div className={className}>
      <p className="leading-relaxed">
        {passage.verses.map((verse) => (
          <span key={verse.number}>
            <sup className="mr-0.5 text-[0.7em] font-semibold text-coral-strong">{verse.number}</sup>
            {verse.text}{' '}
          </span>
        ))}
      </p>
      <p className="mt-2 text-[11px] text-muted-foreground">{passage.translation}</p>
    </div>
  );
}

/**
 * The references found in what is being written. Each one can be opened to
 * check it is the passage meant; anything not listed stays plain text.
 */
export function ScriptureFound({
  text,
  emptyHint = 'Write references like John 3:16 or Psalm 23:1–3 in the text. Members can tap them in the app to read the passage.',
}: {
  text: string;
  emptyHint?: string;
}) {
  const refs = findScripture(text);
  const [open, setOpen] = useState<string | null>(null);
  const active = refs.find((ref) => ref.label === open) ?? null;
  if (!refs.length) {
    return (
      <p className="text-xs text-muted-foreground">{emptyHint}</p>
    );
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted-foreground">
          {refs.length === 1 ? 'Scripture members can tap:' : `${refs.length} scriptures members can tap:`}
        </span>
        {refs.map((ref) => (
          <button
            key={ref.label}
            type="button"
            onClick={() => setOpen(open === ref.label ? null : ref.label)}
            aria-expanded={open === ref.label}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium transition-colors',
              open === ref.label ? 'border-coral/40 bg-coral-soft text-coral-strong' : 'hover:bg-muted',
            )}
          >
            <BookOpen className="size-3.5" />
            {ref.label}
          </button>
        ))}
      </div>
      {active && (
        <div className="relative rounded-lg border bg-muted/40 p-3 pr-9 text-[14px]">
          <button type="button" onClick={() => setOpen(null)} className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Close passage">
            <X className="size-4" />
          </button>
          <p className="mb-1 text-[13px] font-semibold">{active.label}</p>
          <PassageBody scripture={active} />
        </div>
      )}
    </div>
  );
}

/** A paragraph with its references as tappable highlights. */
export function ScriptureText({ text, onOpen }: { text: string; onOpen: (ref: ScriptureRef) => void }) {
  return (
    <>
      {splitScripture(text).map((segment, index) =>
        segment.ref ? (
          // A span, not a button, so a reference wraps with the sentence like a link would.
          <span
            key={index}
            role="button"
            tabIndex={0}
            onClick={() => onOpen(segment.ref!)}
            onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onOpen(segment.ref!))}
            className="cursor-pointer rounded-[3px] bg-[#EF2D3D]/10 font-semibold text-[#C41B29] underline decoration-[#EF2D3D]/40 dark:bg-[#EF2D3D]/20 dark:text-[#FF9AA2] underline-offset-2 [box-decoration-break:clone]"
          >
            {segment.text}
          </span>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
