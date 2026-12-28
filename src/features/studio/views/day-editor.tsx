'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  EllipsisVertical,
  EyeOff,
  ImagePlus,
  Loader2,
  Smartphone,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { bodyDocumentToText, textToParagraphs } from '@/lib/devotion-import';
import { addDays, dateLabel, dayState, monthOf, todayKey } from '@/lib/plan-dates';
import { cn } from '@/lib/utils';
import { useStudio } from '@/features/studio/studio-provider';
import type { DayInput, PlanDay } from '@/features/studio/types';
import { DayStatePill } from '@/features/studio/views/plan-ui';
import { findScripture, QUOTE_VERSIONS, type ScriptureRef } from '@/lib/scripture';
import { PassageBody, ScriptureFound, ScriptureText } from '@/features/studio/views/scripture-ui';

type DayForm = {
  title: string;
  scriptureReference: string;
  scriptureVersion: string;
  /** Kept from days written before the verse box was removed; no longer typed. */
  keyVerse: string;
  body: string;
  reflectionPrompt: string;
  prayer: string;
  confession: string;
  furtherStudy: string;
  youtubeUrl: string;
  imageUrl: string;
  videoUrl: string;
};

/**
 * Splits the devotional text from its prayer. Days written before the prayer
 * had its own box kept it at the end of the text after a "Prayer" line, and
 * may open with a line that only names the day's scripture.
 */
function splitBody(day: PlanDay | undefined) {
  const paragraphs = textToParagraphs(bodyDocumentToText(day?.bodyDocument));
  const scripture = day?.scriptureReference?.trim();
  if (scripture && paragraphs[0]?.trim() === scripture) paragraphs.shift();
  const prayer: string[] = [];
  // "Prayer", "Prayer:" or "Prayer: Lord…", but not "Prayer is…".
  const heading = paragraphs.findIndex((text) => /^prayer\s*(?::.*)?$/i.test(text.trim()));
  if (heading >= 0) {
    const first = /^prayer\s*:?\s*(.*)$/i.exec(paragraphs[heading].trim())?.[1];
    if (first) prayer.push(first);
    prayer.push(...paragraphs.splice(heading).slice(1));
  }
  const kept = day?.prayer?.trim();
  if (kept && !prayer.join('\n').includes(kept)) prayer.push(kept);
  return { body: paragraphs.join('\n\n'), prayer: prayer.join('\n\n') };
}

const formFromDay = (day: PlanDay | undefined): DayForm => {
  const { body, prayer } = splitBody(day);
  return {
    title: day?.title ?? '',
    scriptureReference: day?.scriptureReference ?? '',
    // Days saved with a translation that is no longer offered fall back to the KJV.
    scriptureVersion: QUOTE_VERSIONS.find((version) => version.id === day?.scriptureVersion)?.id ?? 'KJV',
    keyVerse: day?.keyVerse ?? '',
    body,
    reflectionPrompt: day?.reflectionPrompt ?? '',
    prayer,
    confession: day?.confession ?? '',
    furtherStudy: day?.furtherStudy ?? '',
    youtubeUrl: day?.youtubeUrl ?? '',
    imageUrl: day?.imageUrl ?? '',
    videoUrl: day?.videoUrl ?? '',
  };
};

const orNull = (value: string) => value.trim() || null;
const lines = (text: string) => text.split('\n').map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()).filter(Boolean);

const toInput = (form: DayForm): DayInput => {
  const paragraphs = textToParagraphs(form.body);
  return {
    title: form.title.trim(),
    // Shown under the title in the app's lists; the first reference in the text when left empty.
    scriptureReference: orNull(form.scriptureReference) ?? findScripture(form.body)[0]?.label ?? null,
    keyVerse: orNull(form.keyVerse),
    scriptureVersion: form.scriptureVersion,
    bodyDocument: paragraphs.length ? { paragraphs } : null,
    youtubeUrl: orNull(form.youtubeUrl),
    imageUrl: orNull(form.imageUrl),
    videoUrl: orNull(form.videoUrl),
    prayer: orNull(form.prayer),
    reflectionPrompt: orNull(form.reflectionPrompt),
    confession: orNull(form.confession),
    furtherStudy: orNull(form.furtherStudy),
  };
};

/**
 * The editor for one date, in a panel over the calendar. Closing it or moving
 * to another day with unsaved changes asks first.
 */
export function DayEditorSheet() {
  const studio = useStudio();
  const { openDate, plan } = studio;
  const dirty = useRef(false);
  const day = plan?.days.find((item) => item.date === openDate);

  const leave = async (next: string | null) => {
    if (
      dirty.current &&
      !(await studio.confirm({
        title: 'Discard your changes?',
        description: 'This day has edits that are not saved yet.',
        confirmLabel: 'Discard',
        destructive: true,
      }))
    ) {
      return;
    }
    dirty.current = false;
    if (next) studio.openDay(next);
    else studio.setOpenDate(null);
  };

  return (
    <Sheet open={Boolean(openDate)} onOpenChange={(open) => !open && void leave(null)}>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[min(1000px,calc(100vw-2rem))] [&>button:first-child]:hidden"
      >
        {openDate && (
          <DayEditor
            key={`${openDate}-${day?.id ?? 'new'}`}
            date={openDate}
            day={day}
            loading={!plan || plan.month !== monthOf(openDate)}
            onDirty={(value) => {
              dirty.current = value;
            }}
            onNavigate={(next) => void leave(next)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DayEditor({
  date,
  day,
  loading,
  onDirty,
  onNavigate,
}: {
  date: string;
  day: PlanDay | undefined;
  loading: boolean;
  onDirty: (dirty: boolean) => void;
  onNavigate: (date: string) => void;
}) {
  const studio = useStudio();
  const [form, setForm] = useState<DayForm>(() => formFromDay(day));
  const [uploading, setUploading] = useState<'image' | 'video' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const initial = useMemo(() => JSON.stringify(formFromDay(day)), [day]);
  const dirty = JSON.stringify(form) !== initial;
  const state = dayState(day);
  const published = state === 'live' || state === 'scheduled';
  const hasExtras = Boolean(day?.imageUrl || day?.videoUrl);
  // Days that have passed are read-only: they can be read but not written or changed.
  const locked = date < todayKey();

  // A day loaded after the panel opened (a slow month) fills the empty form.
  useEffect(() => {
    if (!dirty) setForm(formFromDay(day));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);

  const set = (key: keyof DayForm) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function upload(kind: 'image' | 'video', file: File | undefined) {
    if (!file) return;
    setUploading(kind);
    const url = await studio.uploadMedia(file);
    setUploading(null);
    if (url) setForm((current) => ({ ...current, [kind === 'image' ? 'imageUrl' : 'videoUrl']: url }));
  }

  async function save() {
    const saved = await studio.saveDay(date, toInput(form));
    if (saved) onDirty(false);
    return saved;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!locked) await save();
  }

  async function publish() {
    if (dirty || !day) {
      if (!form.title.trim()) return;
      const saved = await save();
      if (!saved) return;
    }
    await studio.publishDays([date]);
  }

  const words = form.body.trim() ? form.body.trim().split(/\s+/).length : 0;

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      {/* Which day, where it stands, and the actions for it. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3 border-b px-4 py-3 sm:px-6">
        <div className="flex min-w-0 basis-full items-center gap-1 sm:basis-0 sm:flex-1">
          <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onNavigate(addDays(date, -1))} aria-label="Previous day">
            <ChevronLeft />
          </Button>
          <div className="min-w-0 px-1">
            <SheetTitle className="truncate text-[15px] font-semibold leading-6">{dateLabel(date)}</SheetTitle>
            <SheetDescription asChild>
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground" aria-live="polite">
                <DayStatePill state={state} size="sm" />
                {dirty ? (
                  <span className="inline-flex items-center gap-1.5 text-foreground">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-coral" /> Unsaved
                  </span>
                ) : day ? (
                  <span className="inline-flex items-center gap-1">
                    <Check className="size-3.5 text-success" /> Saved
                  </span>
                ) : null}
              </div>
            </SheetDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onNavigate(addDays(date, 1))} aria-label="Next day">
            <ChevronRight />
          </Button>
          <SheetClose asChild>
            <Button type="button" variant="ghost" size="icon" className="ml-auto size-9 sm:hidden" aria-label="Close">
              <X />
            </Button>
          </SheetClose>
        </div>

        <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
          <Button type="button" variant="ghost" className="h-9 xl:hidden" onClick={() => setPreviewOpen(true)}>
            <Smartphone /> <span className="hidden sm:inline">Preview</span>
          </Button>
          {day && !locked && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="More actions">
                  <EllipsisVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {published && (
                  <DropdownMenuItem onClick={() => void studio.unpublishDays([date])}>
                    <EyeOff /> Unpublish
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={async () => {
                    if (await studio.deleteDay(date)) onDirty(false);
                  }}
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {dirty && !locked && (
            <Button type="button" variant="ghost" className="hidden h-9 sm:inline-flex" onClick={() => setForm(formFromDay(day))}>
              Discard
            </Button>
          )}
          {!locked && (
            <Button type="submit" variant={published ? 'default' : 'outline'} className="h-9" disabled={studio.busy || !dirty}>
              {studio.busy && <Loader2 className="animate-spin" />} Save
            </Button>
          )}
          {!published && !locked && (
            <Button type="button" variant="brand" className="h-9" disabled={studio.busy || !form.title.trim()} onClick={() => void publish()}>
              Publish
            </Button>
          )}
          <SheetClose asChild>
            <Button type="button" variant="ghost" size="icon" className="hidden size-9 sm:inline-flex" aria-label="Close">
              <X />
            </Button>
          </SheetClose>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {locked ? (
          <p className="border-b bg-muted/40 px-4 py-2.5 text-[13px] text-muted-foreground sm:px-6">
            {day
              ? 'This day has passed. You can read it, but it can no longer be changed.'
              : 'Nothing was written for this day, and it has passed, so it can no longer be written.'}
          </p>
        ) : published && (
          <p className="border-b bg-muted/40 px-4 py-2.5 text-[13px] text-muted-foreground sm:px-6">
            {state === 'live'
              ? 'This devotion is in the app. Saving updates it for members right away.'
              : `Published. It opens in the app on ${dateLabel(date, 'short')}; saving updates it.`}
          </p>
        )}
        <div className="grid grid-cols-1 gap-8 px-4 py-6 sm:px-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <fieldset
            disabled={loading || studio.busy || locked}
            className={cn(
              'grid min-w-0 content-start gap-8',
              // Read-only past days stay easy to read, without example text.
              locked && '[&_input:disabled]:opacity-100 [&_textarea:disabled]:opacity-100 [&_input::placeholder]:opacity-0 [&_textarea::placeholder]:opacity-0',
            )}
          >
            <Field label="Title" htmlFor="day-title" description="The name of the day’s devotion, shown at the top of the page.">
              <Input id="day-title" value={form.title} onChange={set('title')} maxLength={200} required className="h-11 text-base md:text-base" placeholder="Planted by the water" />
            </Field>
            <div className="grid gap-4 rounded-lg border p-4">
              <div className="grid gap-0.5">
                <p className="text-sm font-medium">Scripture</p>
                <p className="text-[13px] text-muted-foreground">The Bible verse the day is built on, and the translation it is quoted from.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,240px)]">
                <Field label="Reference" htmlFor="day-scripture">
                  <Input id="day-scripture" value={form.scriptureReference} onChange={set('scriptureReference')} maxLength={300} className="h-10" placeholder="Luke 1:37" />
                </Field>
                <Field label="Translation" htmlFor="day-version">
                  <TranslationPicker value={form.scriptureVersion} onChange={(value) => setForm((current) => ({ ...current, scriptureVersion: value }))} />
                </Field>
              </div>
            </div>
            <Field label="Devotional" htmlFor="day-body" description="The day’s teaching. Write Bible references like John 3:16 in the text; members can tap them to read the verses." hint={<span className="tabular-nums">{words} words. Start a new paragraph with a blank line.</span>}>
              <Textarea
                id="day-body"
                value={form.body}
                onChange={set('body')}
                rows={18}
                className="min-h-[26rem] resize-y text-base leading-7 md:text-base"
                placeholder={'Write the devotional here, with its scriptures.\n\n“Blessed is the one … whose delight is in the law of the Lord” (Psalm 1:1–2).'}
              />
              <ScriptureFound text={form.body} />
            </Field>
            <Field
              label="Practical next steps"
              htmlFor="day-steps"
              description="Simple things to do today. Members read them, then write their reflection in the journal."
              hint="One step per line."
            >
              <Textarea
                id="day-steps"
                value={form.reflectionPrompt}
                onChange={set('reflectionPrompt')}
                rows={4}
                maxLength={4000}
                className="text-base leading-7 md:text-base"
                placeholder={'Write down one worry and give it to God.\nThank Him for one thing before you sleep.'}
              />
            </Field>
            <Field label="Prayer" htmlFor="day-prayer" description="A prayer members can pray after reading.">
              <Textarea id="day-prayer" value={form.prayer} onChange={set('prayer')} rows={4} maxLength={10000} className="text-base leading-7 md:text-base" placeholder="Lord, plant me by your streams…" />
            </Field>
            <Field label="Confession" htmlFor="day-confession" description="A short declaration of faith for members to say aloud.">
              <Textarea id="day-confession" value={form.confession} onChange={set('confession')} rows={3} maxLength={4000} className="text-base leading-7 md:text-base" placeholder="I am planted by the water. I will not fear when heat comes." />
            </Field>
            <Field label="Further study" htmlFor="day-further" description="More scriptures to read on the day’s topic.">
              <Textarea id="day-further" value={form.furtherStudy} onChange={set('furtherStudy')} rows={3} maxLength={2000} className="text-base leading-7 md:text-base" placeholder={'Jeremiah 17:7–8\nPsalm 92:12–15'} />
              <ScriptureFound text={form.furtherStudy} emptyHint="List the scriptures to read next, one per line. Members can tap each one in the app." />
            </Field>
            <Field label="YouTube link" htmlFor="day-youtube" optional description="A video for the day, played at the end of the devotion.">
              <Input id="day-youtube" type="url" value={form.youtubeUrl} onChange={set('youtubeUrl')} className="h-10" placeholder="https://youtu.be/…" />
            </Field>

            <details className="group border-t pt-5" open={hasExtras || undefined}>
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-4 text-muted-foreground transition-transform duration-150 group-open:rotate-90" />
                Image and uploaded video
              </summary>
              <div className="grid gap-8 pt-6">
                <div className="grid gap-6 sm:grid-cols-2">
                  <MediaField kind="image" value={form.imageUrl} uploading={uploading === 'image'} onChange={(value) => setForm({ ...form, imageUrl: value })} onFile={(file) => upload('image', file)} />
                  <MediaField kind="video" value={form.videoUrl} uploading={uploading === 'video'} onChange={(value) => setForm({ ...form, videoUrl: value })} onFile={(file) => upload('video', file)} />
                </div>
              </div>
            </details>
          </fieldset>

          <aside className="hidden xl:block">
            <div className="sticky top-0">
              <PhonePreview date={date} draft={form} />
            </div>
          </aside>
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[94dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl bg-muted p-4 sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-semibold">How {dateLabel(date, 'short')} looks in the app</DialogTitle>
          </DialogHeader>
          <PhonePreview date={date} draft={form} framed={false} />
        </DialogContent>
      </Dialog>
    </form>
  );
}

const LANGUAGES = [...new Set(QUOTE_VERSIONS.map((version) => version.language))];

/** A button showing the day's translation; it opens a list to search by name or short name. */
function TranslationPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = QUOTE_VERSIONS.find((version) => version.id === value);
  return (
    <>
      <button
        type="button"
        id="day-version"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-foreground/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="truncate">{current ? `${current.id} · ${current.name}` : 'Choose a translation'}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search translations, e.g. NET or Yoruba" />
        <CommandList>
          <CommandEmpty>No translation by that name.</CommandEmpty>
          {LANGUAGES.map((language) => (
            <CommandGroup key={language} heading={language}>
              {QUOTE_VERSIONS.filter((version) => version.language === language).map((version) => (
                <CommandItem
                  key={version.id}
                  value={`${version.id} ${version.name} ${version.language}`}
                  onSelect={() => {
                    onChange(version.id);
                    setOpen(false);
                  }}
                >
                  <span className="w-10 font-semibold">{version.id}</span>
                  {version.name}
                  {version.id === value && <Check className="ml-auto" />}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  description,
  hint,
  children,
}: {
  label: React.ReactNode;
  htmlFor: string;
  optional?: boolean;
  /** What the box is for, under its label. */
  description?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-w-0 content-start gap-2">
      <Label htmlFor={htmlFor} className="flex items-center gap-1.5">
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {description && <p className="-mt-1 text-[13px] text-muted-foreground">{description}</p>}
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function MediaField({
  kind,
  value,
  uploading,
  onChange,
  onFile,
}: {
  kind: 'image' | 'video';
  value: string;
  uploading: boolean;
  onChange: (value: string) => void;
  onFile: (file: File | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const Icon = kind === 'image' ? ImagePlus : Video;
  return (
    <div className="grid content-start gap-2">
      <Label>
        {kind === 'image' ? 'Image' : 'Video'} <span className="font-normal text-muted-foreground">(optional)</span>
      </Label>
      {value ? (
        <div className="relative overflow-hidden rounded-md bg-muted">
          {kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="aspect-video w-full object-cover" />
          ) : (
            <video src={value} className="aspect-video w-full bg-black object-cover" controls preload="metadata" />
          )}
          <Button type="button" size="icon" variant="secondary" className="absolute right-2 top-2 size-8 rounded-full" onClick={() => onChange('')} aria-label={`Remove ${kind}`}>
            <X />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-28 flex-col items-center justify-center gap-2 rounded-md bg-muted text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
        >
          {uploading ? <Loader2 className="size-5 animate-spin" /> : <Icon className="size-5" />}
          {uploading ? 'Uploading…' : `Upload ${kind}`}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={kind === 'image' ? 'image/*' : 'video/*'}
        className="sr-only"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder="or paste a link" className="h-9" type="url" />
    </div>
  );
}

function PhonePreview({ date, draft, framed = true }: { date: string; draft: DayForm; framed?: boolean }) {
  const paragraphs = textToParagraphs(draft.body);
  const reference = draft.scriptureReference.trim() || findScripture(draft.body)[0]?.label;
  const verse = draft.keyVerse.trim();
  const steps = lines(draft.reflectionPrompt);
  const further = findScripture(draft.furtherStudy);
  const [open, setOpen] = useState<ScriptureRef | null>(null);
  const screen = (
    <div className="relative h-full overflow-y-auto bg-[#F8F5ED] text-[#1F2937] scrollbar-none">
      {draft.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={draft.imageUrl} alt="" className="h-40 w-full object-cover" />
      ) : (
        <div className={framed ? 'h-12' : 'h-2'} />
      )}
      <div className="px-5 pb-8 pt-4">
        <p className="text-[11px] font-bold text-[#D0202F]">{dateLabel(date, 'short')}</p>
        <h3 className="mt-1 font-display text-[22px] font-extrabold leading-tight tracking-[-0.01em] text-[#0B1F3B]">
          {draft.title || <span className="text-[#8797A7]">Untitled day</span>}
        </h3>
        {(reference || verse) && (
          <div className="mt-3 rounded-xl bg-white p-3">
            {reference && (
              <p className="text-[11px] font-bold text-[#0B1F3B]">
                {reference}
                {verse && <span className="font-semibold text-[#536274]"> · {draft.scriptureVersion}</span>}
              </p>
            )}
            {verse && <p className="mt-1 text-[14px] font-semibold leading-snug text-[#0B1F3B]">{verse}</p>}
          </div>
        )}
        <div className="mt-4 grid gap-3 text-[13px] leading-relaxed">
          {paragraphs.length ? (
            paragraphs.map((text, index) => (
              <p key={index}>
                <ScriptureText text={text} onOpen={setOpen} />
              </p>
            ))
          ) : (
            <p className="text-[#8797A7]">The devotional appears here as you type.</p>
          )}
        </div>
        {steps.length > 0 && (
          <div className="mt-4 rounded-xl border border-[#E5E7EB] p-3">
            <p className="text-[11px] font-bold text-[#0B1F3B]">Practical next steps</p>
            <ul className="mt-1 grid list-disc gap-1 pl-4 text-[13px] leading-relaxed">
              {steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] font-bold text-[#C41B29]">Write your reflection</p>
          </div>
        )}
        {draft.prayer.trim() && (
          <div className="mt-3 rounded-xl bg-[#0B1F3B] p-3 text-white">
            <p className="text-[11px] font-bold">Prayer</p>
            <p className="mt-1 whitespace-pre-line text-[13px] italic leading-relaxed">{draft.prayer.trim()}</p>
          </div>
        )}
        {draft.confession.trim() && (
          <div className="mt-3 rounded-xl border-l-[3px] border-[#EF2D3D] bg-white p-3">
            <p className="text-[11px] font-bold text-[#0B1F3B]">Confession</p>
            <p className="mt-1 whitespace-pre-line text-[13px] font-semibold leading-relaxed text-[#0B1F3B]">{draft.confession.trim()}</p>
          </div>
        )}
        {further.length > 0 && (
          <div className="mt-3">
            <p className="text-[11px] font-bold text-[#0B1F3B]">Further study</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {further.map((ref) => (
                <button key={ref.label} type="button" onClick={() => setOpen(ref)} className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0B1F3B]">
                  {ref.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {draft.youtubeUrl.trim() && (
          <div className="mt-3 flex aspect-video items-center justify-center rounded-xl bg-[#0B1F3B] text-[12px] font-semibold text-white">
            YouTube video
          </div>
        )}
      </div>
      {open && (
        // What a member sees after tapping a scripture: the passage over the reading, closed with Done.
        <div className="sticky bottom-0 z-10 rounded-t-2xl border-t bg-white px-4 pb-5 pt-3 shadow-[0_-12px_30px_-12px_rgb(11_31_59/0.35)]">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-bold text-[#0B1F3B]">{open.label}</p>
            <button type="button" onClick={() => setOpen(null)} className="text-[12px] font-semibold text-[#C41B29]">
              Done
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto text-[13px] text-[#1F2937]">
            <PassageBody scripture={open} />
          </div>
        </div>
      )}
    </div>
  );
  if (!framed) return <div className="h-[70dvh] overflow-hidden rounded-xl">{screen}</div>;
  return (
    <div>
      <p className="mb-3 text-[13px] font-medium text-muted-foreground">In the app</p>
      <div className="mx-auto w-[260px] rounded-[2.4rem] bg-[#0B1F3B] p-[8px] shadow-[0_20px_40px_-20px_rgb(11_31_59/0.5)]">
        <div className="relative h-[520px] overflow-hidden rounded-[1.9rem]">
          <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0B1F3B]" />
          {screen}
        </div>
      </div>
    </div>
  );
}
