/**
 * Bulk import of devotional days from a spreadsheet (CSV or tab-separated,
 * e.g. pasted from Google Sheets or Excel) or a JSON file.
 *
 * One row per day. Columns (header names are case-insensitive, spaces and
 * dashes count as underscores):
 *
 *   date              2026-12-05 (or `day`: 1, 2, 3… counted from a chosen start
 *                     date, so a 30-day series can begin on any date)
 *   title             required, up to 200 characters
 *   scripture         e.g. "Psalm 23:1-6"
 *   scripture_version a short name from QUOTE_VERSIONS, e.g. KJV, NET or YOR (KJV when left empty)
 *   key_verse         the words of the scripture, quoted at the top of the devotion
 *   body              the devotional text; each line becomes a paragraph
 *   practical_next_steps  one step per line; members answer them in their journal
 *   prayer
 *   confession
 *   further_study     scripture references, one per line
 *   youtube_url       https://www.youtube.com/watch?v=… or https://youtu.be/…
 *   image_url         https://…
 *   video_url         https://…
 */

import { addDays, todayKey } from './plan-dates';

/** The most days one import can save, matching the API. */
const MAX_IMPORT_DAYS = 100;
import { findScripture, QUOTE_VERSIONS } from './scripture';

export const IMPORT_COLUMNS = [
  'date',
  'day',
  'title',
  'scripture',
  'scripture_version',
  'key_verse',
  'body',
  'practical_next_steps',
  'prayer',
  'confession',
  'further_study',
  'youtube_url',
  'image_url',
  'video_url',
] as const;

type Column = (typeof IMPORT_COLUMNS)[number];

const ALIASES: Record<string, Column> = {
  date: 'date',
  devotion_date: 'date',
  publish_date: 'date',
  release_date: 'date',
  release_at: 'date',
  releaseat: 'date',
  day: 'day',
  day_number: 'day',
  daynumber: 'day',
  number: 'day',
  title: 'title',
  day_title: 'title',
  scripture: 'scripture',
  scripture_reference: 'scripture',
  scripturereference: 'scripture',
  verse: 'scripture',
  bible_verse: 'scripture',
  scripture_version: 'scripture_version',
  version: 'scripture_version',
  translation: 'scripture_version',
  bible_version: 'scripture_version',
  key_verse: 'key_verse',
  keyverse: 'key_verse',
  memory_verse: 'key_verse',
  verse_of_the_day: 'key_verse',
  body: 'body',
  text: 'body',
  devotional: 'body',
  devotional_text: 'body',
  content: 'body',
  practical_next_steps: 'practical_next_steps',
  next_steps: 'practical_next_steps',
  steps: 'practical_next_steps',
  reflection_prompt: 'practical_next_steps',
  reflectionprompt: 'practical_next_steps',
  reflection: 'practical_next_steps',
  reflection_question: 'practical_next_steps',
  prayer: 'prayer',
  confession: 'confession',
  confessions: 'confession',
  further_study: 'further_study',
  furtherstudy: 'further_study',
  further_reading: 'further_study',
  youtube_url: 'youtube_url',
  youtubeurl: 'youtube_url',
  youtube: 'youtube_url',
  image_url: 'image_url',
  imageurl: 'image_url',
  image: 'image_url',
  cover_image: 'image_url',
  video_url: 'video_url',
  videourl: 'video_url',
  video: 'video_url',
};

/** What the API's bulk endpoint accepts for each day. */
export type DayPayload = {
  date: string;
  title: string;
  scriptureReference: string | null;
  keyVerse: string | null;
  scriptureVersion: string | null;
  bodyDocument: { paragraphs: string[] } | null;
  prayer: string | null;
  reflectionPrompt: string | null;
  confession: string | null;
  furtherStudy: string | null;
  youtubeUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
};

export type ImportRow = {
  /** Line or item number in the source, for error messages. */
  source: number;
  day: DayPayload;
  errors: string[];
};

export type ImportResult = {
  rows: ImportRow[];
  /** Problems with the file as a whole (no header, unknown columns, …). */
  problems: string[];
  /** Columns that were not recognised and were ignored. */
  ignoredColumns: string[];
};

// Same rule as the API (youtube-url.policy.ts), so a row that passes here is accepted there.
const YOUTUBE_PATTERN =
  /^https:\/\/(?:(?:www|m|music)\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=[A-Za-z0-9_-]{11}(?:[&#][^#]*)?|(?:shorts|embed|live)\/[A-Za-z0-9_-]{11}(?:[?&#][^#]*)?)$|^https:\/\/youtu\.be\/[A-Za-z0-9_-]{11}(?:[?&#][^#]*)?$/i;
const HTTPS_PATTERN = /^https:\/\/[^\s]+$/i;

/** Splits devotional text into paragraphs: every non-empty line is one. */
export function textToParagraphs(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The text an editor shows for a stored body document. */
export function bodyDocumentToText(body: Record<string, unknown> | null | undefined) {
  if (!body) return '';
  if (Array.isArray(body.paragraphs)) {
    return body.paragraphs
      .filter((paragraph): paragraph is string => typeof paragraph === 'string')
      .join('\n\n');
  }
  return typeof body.text === 'string' ? body.text : '';
}

/** Parses delimited text (RFC 4180 quoting) into rows of cells. */
export function parseDelimited(input: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const text = input.replace(/^﻿/, '');
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
}

/** Picks the delimiter used in the header line: tab, semicolon or comma. */
function detectDelimiter(text: string) {
  const firstLine = text.replace(/^﻿/, '').split(/\r?\n/, 1)[0] ?? '';
  const counts = [
    ['\t', firstLine.split('\t').length],
    [';', firstLine.split(';').length],
    [',', firstLine.split(',').length],
  ] as const;
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

function normaliseHeader(header: string): Column | undefined {
  const key = header
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  return ALIASES[key] ?? ALIASES[key.replace(/_/g, '')];
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "2026-12-05", "2026-12-05 06:00" or anything the browser reads as a date. */
function parseDate(value: string): string | undefined {
  const trimmed = value.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/.exec(trimmed);
  const date = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(trimmed);
  if (Number.isNaN(date.getTime())) return undefined;
  if (iso && (date.getMonth() !== Number(iso[2]) - 1 || date.getDate() !== Number(iso[3]))) return undefined;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function buildRow(source: number, values: Partial<Record<Column, string>>, start: string): ImportRow {
  const errors: string[] = [];
  const get = (column: Column) => (values[column] ?? '').trim();

  let date = '';
  if (get('date')) {
    date = parseDate(get('date')) ?? '';
    if (!date) errors.push(`Date must look like 2026-12-05 (got “${get('date')}”).`);
  } else {
    const dayText = get('day').replace(/^day\s*/i, '');
    const dayNumber = Number(dayText);
    if (!dayText) errors.push('Date is missing.');
    else if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > MAX_IMPORT_DAYS) {
      errors.push(`Day must be a whole number from 1 to ${MAX_IMPORT_DAYS} (got “${get('day')}”).`);
    } else {
      // Day 1 is the start date; the rest follow on, across months if need be.
      date = addDays(start, dayNumber - 1);
    }
  }

  const title = get('title');
  if (!title) errors.push('Title is missing.');
  else if (title.length > 200) errors.push('Title is longer than 200 characters.');

  const scripture = get('scripture');
  if (scripture.length > 300) errors.push('Scripture is longer than 300 characters.');
  const version = (get('scripture_version') || 'KJV').toUpperCase();
  if (!QUOTE_VERSIONS.some((item) => item.id === version)) {
    errors.push(`Translation must be one of ${QUOTE_VERSIONS.map((item) => item.id).join(', ')} (got “${get('scripture_version')}”).`);
  }
  const keyVerse = get('key_verse');
  if (keyVerse.length > 2_000) errors.push('Key verse is longer than 2,000 characters.');

  const paragraphs = textToParagraphs(values.body ?? '');
  const steps = get('practical_next_steps');
  if (steps.length > 4_000) errors.push('Practical next steps are longer than 4,000 characters.');
  const prayer = get('prayer');
  if (prayer.length > 10_000) errors.push('Prayer is longer than 10,000 characters.');
  const confession = get('confession');
  if (confession.length > 4_000) errors.push('Confession is longer than 4,000 characters.');
  const furtherStudy = get('further_study');
  if (furtherStudy.length > 2_000) errors.push('Further study is longer than 2,000 characters.');

  const youtube = get('youtube_url');
  if (youtube && !YOUTUBE_PATTERN.test(youtube)) {
    errors.push('YouTube link must look like https://www.youtube.com/watch?v=… or https://youtu.be/….');
  }
  const image = get('image_url');
  if (image && !HTTPS_PATTERN.test(image)) errors.push('Image URL must start with https://.');
  const video = get('video_url');
  if (video && !HTTPS_PATTERN.test(video)) errors.push('Video URL must start with https://.');

  return {
    source,
    errors,
    day: {
      date,
      title,
      scriptureReference: scripture || findScripture(paragraphs.join('\n'))[0]?.label || null,
      keyVerse: keyVerse || null,
      scriptureVersion: keyVerse ? version : null,
      bodyDocument: paragraphs.length ? { paragraphs } : null,
      prayer: prayer || null,
      reflectionPrompt: steps || null,
      confession: confession || null,
      furtherStudy: furtherStudy || null,
      youtubeUrl: youtube || null,
      imageUrl: image || null,
      videoUrl: video || null,
    },
  };
}

function finish(rows: ImportRow[], problems: string[], ignoredColumns: string[]): ImportResult {
  if (rows.length > 100) problems.push(`The file has ${rows.length} days; import at most 100 at a time.`);
  const seen = new Map<string, number>();
  const today = todayKey();
  for (const row of rows) {
    const { date } = row.day;
    if (!date) continue;
    if (date < today) row.errors.push(`${date} has passed, so it can no longer be written.`);
    const first = seen.get(date);
    if (first !== undefined) {
      row.errors.push(`${date} also appears on row ${first}.`);
    } else {
      seen.set(date, row.source);
    }
  }
  rows.sort((a, b) => (a.day.date || '9').localeCompare(b.day.date || '9'));
  return { rows, problems, ignoredColumns };
}

function importJson(text: string, start: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return {
      rows: [],
      problems: [`This is not valid JSON (${error instanceof Error ? error.message : 'parse error'}).`],
      ignoredColumns: [],
    };
  }
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { days?: unknown }).days)
      ? (parsed as { days: unknown[] }).days
      : null;
  if (!list) {
    return {
      rows: [],
      problems: ['The JSON must be a list of days, or an object with a "days" list.'],
      ignoredColumns: [],
    };
  }
  const ignored = new Set<string>();
  const rows = list.map((item, index) => {
    const values: Partial<Record<Column, string>> = {};
    if (item && typeof item === 'object') {
      for (const [key, raw] of Object.entries(item as Record<string, unknown>)) {
        const column = normaliseHeader(key.replace(/([a-z])([A-Z])/g, '$1_$2'));
        if (!column) {
          ignored.add(key);
          continue;
        }
        values[column] = Array.isArray(raw)
          ? raw.map(String).join('\n')
          : raw && typeof raw === 'object' && Array.isArray((raw as { paragraphs?: unknown }).paragraphs)
            ? (raw as { paragraphs: unknown[] }).paragraphs.map(String).join('\n')
            : raw === null || raw === undefined
              ? ''
              : String(raw);
      }
    }
    return buildRow(index + 1, values, start);
  });
  return finish(rows, [], [...ignored]);
}

/**
 * Reads a CSV/TSV/JSON text into validated day rows. Rows that give only a
 * day number count from `start` ("2026-12-20"): day 1 is that date.
 */
export function importDays(text: string, start: string): ImportResult {
  const trimmed = text.trim();
  if (!trimmed) return { rows: [], problems: ['The file is empty.'], ignoredColumns: [] };
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) return importJson(trimmed, start);

  const table = parseDelimited(trimmed, detectDelimiter(trimmed));
  const [header = [], ...body] = table;
  const columns = header.map(normaliseHeader);
  const problems: string[] = [];
  if (!(columns.includes('date') || columns.includes('day')) || !columns.includes('title')) {
    problems.push(
      'The first row must be the column names, including “date” (or “day”) and “title”. Download the example file to see the layout.',
    );
    return { rows: [], problems, ignoredColumns: [] };
  }
  const ignoredColumns = header.filter((name, index) => name.trim() && !columns[index]);
  const rows: ImportRow[] = [];
  body.forEach((cells, index) => {
    const values: Partial<Record<Column, string>> = {};
    columns.forEach((column, position) => {
      if (column) values[column] = cells[position] ?? '';
    });
    // A row with only its day number (like the blank template) is not filled in yet.
    const filled = Object.entries(values).some(
      ([column, value]) => column !== 'day' && column !== 'date' && value?.trim(),
    );
    if (filled) rows.push(buildRow(index + 2, values, start));
  });
  if (rows.length === 0) problems.push('No days are filled in yet. Add at least a title to a row.');
  return finish(rows, problems, ignoredColumns);
}
