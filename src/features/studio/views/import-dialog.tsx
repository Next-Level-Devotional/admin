'use client';

import { useMemo, useRef, useState, type DragEvent } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardPaste, Download, FileSpreadsheet, Loader2, Upload, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { importDays } from '@/lib/devotion-import';
import { addDays, dateLabel, todayKey } from '@/lib/plan-dates';
import { useStudio } from '@/features/studio/studio-provider';

const COLUMN_GUIDE: Array<[string, string, boolean]> = [
  ['date', '2026-12-05, or use “day” with 1, 2, 3… counted from the start date you pick', true],
  ['title', 'The day’s title', true],
  ['scripture', 'The day’s scripture, e.g. Luke 1:37', false],
  ['scripture_version', 'The short name, e.g. KJV, NET, BSB or YOR. KJV when empty.', false],
  ['key_verse', 'The words of that scripture, quoted at the top of the devotion', false],
  ['body', 'The devotional, with its scriptures. A blank line starts a new paragraph.', false],
  ['practical_next_steps', 'One step per line. Members write their reflection on them.', false],
  ['prayer', 'The day’s prayer', false],
  ['confession', 'The day’s confession', false],
  ['further_study', 'Scriptures to read next, one per line', false],
  ['youtube_url', 'https://youtu.be/…', false],
  ['image_url', 'https://…', false],
  ['video_url', 'https://…', false],
];

const DOWNLOADS = [
  { href: '/templates/devotional-days-example.csv', label: 'Example CSV', note: '3 filled-in days' },
  { href: '/templates/devotional-days-template.csv', label: 'Blank template', note: 'Days 1–31, ready to fill' },
  { href: '/templates/devotional-days-example.json', label: 'Example JSON', note: 'For developers' },
];

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const studio = useStudio();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Day 1 of a "day"-numbered file: the first day of the month on screen, or today if that has passed.
  const [start, setStart] = useState(() => {
    const first = `${studio.planMonth}-01`;
    return first > todayKey() ? first : todayKey();
  });
  const result = useMemo(() => (text.trim() && start ? importDays(text, start) : null), [text, start]);
  const valid = result?.rows.filter((row) => row.errors.length === 0) ?? [];
  const invalid = result?.rows.filter((row) => row.errors.length > 0) ?? [];
  const canImport = Boolean(result) && result!.problems.length === 0 && invalid.length === 0 && valid.length > 0;
  const existing = new Set(studio.plan?.days.map((day) => day.date));
  const overwrites = valid.filter((row) => existing.has(row.day.date)).length;

  async function readFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setText(await file.text());
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void readFile(event.dataTransfer.files[0]);
  }

  function reset() {
    setText('');
    setFileName('');
  }

  async function submit() {
    if (!canImport) return;
    const ok = await studio.importDays(valid.map((row) => row.day));
    if (ok) {
      reset();
      onOpenChange(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b p-5 text-left sm:p-6">
          <DialogTitle className="font-display text-xl font-extrabold tracking-[-0.01em]">Import days</DialogTitle>
          <DialogDescription>
            Fill in a spreadsheet (Excel, Google Sheets or Numbers), save it as CSV, and drop it here. Rows with a day number (1, 2, 3…) count from the start date below, so a 30-day series can begin on any date. Every row is checked before anything is saved.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="import-start">Day 1 is on</Label>
              <Input
                id="import-start"
                type="date"
                min={todayKey()}
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className="w-44"
              />
            </div>
            {start && (
              <p className="pb-2 text-sm text-muted-foreground">
                30 days run to {dateLabel(addDays(start, 29), 'short')}.
              </p>
            )}
          </div>
          {!result ? (
            <Tabs defaultValue="file">
              <TabsList className="mb-4 grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
                <TabsTrigger value="file">Upload</TabsTrigger>
                <TabsTrigger value="paste">Paste</TabsTrigger>
                <TabsTrigger value="format">Format</TabsTrigger>
              </TabsList>

              <TabsContent value="file" className="grid gap-5">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={cn(
                    'flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed px-6 py-12 text-center transition',
                    dragging ? 'border-primary bg-muted/60 ring-1 ring-primary' : 'hover:border-input hover:bg-muted/40',
                  )}
                >
                  <span className="grid size-14 place-items-center rounded-xl bg-muted text-foreground">
                    <Upload className="size-6" />
                  </span>
                  <span className="font-semibold">Drop a file here or tap to choose</span>
                  <span className="text-sm text-muted-foreground">.csv, .tsv, .txt or .json</span>
                </button>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json"
                  className="sr-only"
                  onChange={(event) => {
                    void readFile(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <Downloads />
              </TabsContent>

              <TabsContent value="paste" className="grid gap-3">
                <p className="text-sm text-muted-foreground">
                  Copy the cells from your spreadsheet, including the header row, and paste them here.
                </p>
                <PasteBox onPaste={(value) => { setFileName('Pasted text'); setText(value); }} />
              </TabsContent>

              <TabsContent value="format">
                <ColumnGuide />
              </TabsContent>
            </Tabs>
          ) : (
            <div className="grid gap-4">
              <div className="flex items-center gap-3 rounded-md border bg-muted/30 p-3">
                <FileSpreadsheet className="size-5 shrink-0 text-coral" />
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{fileName}</p>
                <Button variant="ghost" size="sm" onClick={reset}>Choose another</Button>
              </div>

              {result.problems.map((problem) => (
                <Notice key={problem} tone="error">{problem}</Notice>
              ))}
              {result.ignoredColumns.length > 0 && (
                <Notice tone="warning">Ignored unknown columns: {result.ignoredColumns.join(', ')}</Notice>
              )}
              {result.problems.length === 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Ready" value={valid.length} tone="success" />
                  <Stat label="With errors" value={invalid.length} tone={invalid.length ? 'error' : 'muted'} />
                </div>
              )}
              {overwrites > 0 && invalid.length === 0 && (
                <Notice tone="warning">
                  {overwrites} day{overwrites === 1 ? ' is' : 's are'} already written and will be replaced.
                </Notice>
              )}

              {result.rows.length > 0 && (
                <div className="overflow-hidden rounded-md border">
                  <div className="max-h-80 overflow-y-auto">
                    {result.rows.map((row) => (
                      <div key={row.source} className="flex items-start gap-3 border-b p-3 last:border-0">
                        {row.errors.length ? (
                          <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                        ) : (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">
                            <span className="font-semibold tabular-nums">{row.day.date ? dateLabel(row.day.date, 'short') : 'No date'}</span>
                            <span className="ml-2 text-muted-foreground">{row.day.title || 'No title'}</span>
                          </p>
                          {row.errors.length > 0 ? (
                            <ul className="mt-1 text-xs text-destructive">
                              {row.errors.map((error) => (
                                <li key={error}>Row {row.source}: {error}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {[
                                row.day.scriptureReference,
                                row.day.bodyDocument && `${row.day.bodyDocument.paragraphs.length} paragraphs`,
                                row.day.youtubeUrl && 'YouTube',
                                row.day.imageUrl && 'image',
                              ]
                                .filter(Boolean)
                                .join(', ') || 'Title only'}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 border-t p-4 sm:p-5">
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button className="h-10" disabled={!canImport || studio.busy} onClick={submit}>
            {studio.busy && <Loader2 className="animate-spin" />}
            {canImport ? `Import ${valid.length} day${valid.length === 1 ? '' : 's'}` : 'Import'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PasteBox({ onPaste }: { onPaste: (value: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <>
      <Textarea
        rows={10}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={'date\ttitle\tscripture\tbody\n2026-12-01\tPlanted by the water\tPsalm 1:1–3\tBlessed is the one…'}
        className="font-mono text-xs"
      />
      <Button className="h-11 justify-self-start rounded-xl" disabled={!value.trim()} onClick={() => onPaste(value)}>
        <ClipboardPaste /> Check these rows
      </Button>
    </>
  );
}

function Downloads() {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Start from an example</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {DOWNLOADS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            download
            className="flex items-center gap-3 rounded-md border p-3 transition hover:border-input hover:bg-muted/40"
          >
            <Download className="size-4 shrink-0 text-coral" />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{item.label}</span>
              <span className="block text-xs text-muted-foreground">{item.note}</span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

function ColumnGuide() {
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        The first row holds the column names, then one row per day. Columns can be in any order; only <strong className="text-foreground">date</strong> (or{' '}
        <strong className="text-foreground">day</strong>) and <strong className="text-foreground">title</strong> are required. Commas, tabs and semicolons all work.
      </p>
      <div className="overflow-hidden rounded-md border">
        {COLUMN_GUIDE.map(([name, example, required]) => (
          <div key={name} className="flex items-center gap-3 border-b px-3 py-2.5 text-sm last:border-0">
            <code className="w-36 shrink-0 font-mono text-xs font-semibold">{name}</code>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{example}</span>
            {required && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-coral">required</span>}
          </div>
        ))}
      </div>
      <Downloads />
    </div>
  );
}

function Notice({ tone, children }: { tone: 'error' | 'warning'; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-xl p-3 text-sm',
        tone === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-warning-soft text-warning',
      )}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: 'success' | 'error' | 'muted' }) {
  return (
    <div className="rounded-md border p-3">
      <p
        className={cn(
          'font-display text-[28px] font-extrabold tracking-[-0.02em]',
          tone === 'success' && 'text-success',
          tone === 'error' && 'text-destructive',
          tone === 'muted' && 'text-muted-foreground',
        )}
      >
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
