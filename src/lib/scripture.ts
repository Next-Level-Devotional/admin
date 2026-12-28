/**
 * Finds Bible references written in a devotional ("John 3:16",
 * "Psalm 23:1–3", "1 Cor 13") and fetches their text from the Free Use Bible
 * API (https://bible.helloao.org). The same file is used by the admin and the
 * mobile app, so a reference the admin highlights is one the app can open.
 */

type Book = { id: string; name: string; chapters: number; aliases: string[] };

// USFM book ids, display names, chapter counts and accepted spellings.
const BOOKS: Book[] = [
  ['GEN', 'Genesis', 50, ['Gen', 'Gn']],
  ['EXO', 'Exodus', 40, ['Exod', 'Exo']],
  ['LEV', 'Leviticus', 27, ['Lev']],
  ['NUM', 'Numbers', 36, ['Num']],
  ['DEU', 'Deuteronomy', 34, ['Deut', 'Dt']],
  ['JOS', 'Joshua', 24, ['Josh']],
  ['JDG', 'Judges', 21, ['Judg']],
  ['RUT', 'Ruth', 4, []],
  ['1SA', '1 Samuel', 31, ['1 Sam']],
  ['2SA', '2 Samuel', 24, ['2 Sam']],
  ['1KI', '1 Kings', 22, ['1 Kgs']],
  ['2KI', '2 Kings', 25, ['2 Kgs']],
  ['1CH', '1 Chronicles', 29, ['1 Chron', '1 Chr']],
  ['2CH', '2 Chronicles', 36, ['2 Chron', '2 Chr']],
  ['EZR', 'Ezra', 10, []],
  ['NEH', 'Nehemiah', 13, ['Neh']],
  ['EST', 'Esther', 10, ['Esth']],
  ['JOB', 'Job', 42, []],
  ['PSA', 'Psalm', 150, ['Psalms', 'Ps', 'Psa']],
  ['PRO', 'Proverbs', 31, ['Prov', 'Pr']],
  ['ECC', 'Ecclesiastes', 12, ['Eccl', 'Eccles']],
  ['SNG', 'Song of Solomon', 8, ['Song of Songs', 'Song']],
  ['ISA', 'Isaiah', 66, ['Isa']],
  ['JER', 'Jeremiah', 52, ['Jer']],
  ['LAM', 'Lamentations', 5, ['Lam']],
  ['EZK', 'Ezekiel', 48, ['Ezek']],
  ['DAN', 'Daniel', 12, ['Dan']],
  ['HOS', 'Hosea', 14, ['Hos']],
  ['JOL', 'Joel', 3, []],
  ['AMO', 'Amos', 9, []],
  ['OBA', 'Obadiah', 1, ['Obad']],
  ['JON', 'Jonah', 4, []],
  ['MIC', 'Micah', 7, ['Mic']],
  ['NAM', 'Nahum', 3, ['Nah']],
  ['HAB', 'Habakkuk', 3, ['Hab']],
  ['ZEP', 'Zephaniah', 3, ['Zeph']],
  ['HAG', 'Haggai', 2, ['Hag']],
  ['ZEC', 'Zechariah', 14, ['Zech']],
  ['MAL', 'Malachi', 4, ['Mal']],
  ['MAT', 'Matthew', 28, ['Matt', 'Mt']],
  ['MRK', 'Mark', 16, ['Mk']],
  ['LUK', 'Luke', 24, ['Lk']],
  ['JHN', 'John', 21, ['Jn']],
  ['ACT', 'Acts', 28, []],
  ['ROM', 'Romans', 16, ['Rom']],
  ['1CO', '1 Corinthians', 16, ['1 Cor']],
  ['2CO', '2 Corinthians', 13, ['2 Cor']],
  ['GAL', 'Galatians', 6, ['Gal']],
  ['EPH', 'Ephesians', 6, ['Eph']],
  ['PHP', 'Philippians', 4, ['Phil']],
  ['COL', 'Colossians', 4, ['Col']],
  ['1TH', '1 Thessalonians', 5, ['1 Thess', '1 Thes']],
  ['2TH', '2 Thessalonians', 3, ['2 Thess', '2 Thes']],
  ['1TI', '1 Timothy', 6, ['1 Tim']],
  ['2TI', '2 Timothy', 4, ['2 Tim']],
  ['TIT', 'Titus', 3, []],
  ['PHM', 'Philemon', 1, ['Philem']],
  ['HEB', 'Hebrews', 13, ['Heb']],
  ['JAS', 'James', 5, ['Jas']],
  ['1PE', '1 Peter', 5, ['1 Pet']],
  ['2PE', '2 Peter', 3, ['2 Pet']],
  ['1JN', '1 John', 5, ['1 Jn']],
  ['2JN', '2 John', 1, ['2 Jn']],
  ['3JN', '3 John', 1, ['3 Jn']],
  ['JUD', 'Jude', 1, []],
  ['REV', 'Revelation', 22, ['Rev', 'Revelations']],
].map(([id, name, chapters, aliases]) => ({
  id: id as string,
  name: name as string,
  chapters: chapters as number,
  aliases: aliases as string[],
}));

export type ScriptureRef = {
  /** USFM book id, e.g. "JHN". */
  book: string;
  bookName: string;
  chapter: number;
  verseStart: number | null;
  verseEnd: number | null;
  /** "John 3:16", "Psalm 23:1–3", "Romans 8". */
  label: string;
};

export type ScriptureSegment = { text: string; ref?: ScriptureRef };

const NUMBERED = /^([123]) (.+)$/;
const ORDINALS: Record<string, string[]> = { '1': ['1', 'I', 'First', '1st'], '2': ['2', 'II', 'Second', '2nd'], '3': ['3', 'III', 'Third', '3rd'] };
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every spelling of every book, longest first so "1 John" wins over "John".
const NAMES = new Map<string, Book>();
for (const book of BOOKS) {
  for (const spelling of [book.name, ...book.aliases]) {
    const numbered = NUMBERED.exec(spelling);
    const forms = numbered ? ORDINALS[numbered[1]].map((prefix) => `${prefix} ${numbered[2]}`) : [spelling];
    for (const form of forms) {
      NAMES.set(form.toLowerCase(), book);
      if (numbered && /^\d$/.test(form[0])) NAMES.set(form.replace(' ', '').toLowerCase(), book);
    }
  }
}
const NAME_PATTERN = [...NAMES.keys()]
  .sort((a, b) => b.length - a.length)
  .map((name) => escape(name).replace(/ /g, '\\s+'))
  .join('|');

// What may come before a reference: start of text or a non-letter, non-digit.
// (A capture group rather than a lookbehind, which some JS engines lack.)
const REFERENCE = new RegExp(
  `(^|[^A-Za-z0-9\u00C0-\u024F])(${NAME_PATTERN})\\.?\\s+(\\d{1,3})(?:\\s*[:.]\\s*(\\d{1,3})(?:\\s*[-\u2013\u2014]\\s*(\\d{1,3}))?)?(?![A-Za-z0-9\u00C0-\u024F]|:\\d)`,
  'gi',
);

function toRef(match: RegExpExecArray): ScriptureRef | null {
  const [, , rawName, first, second, third] = match;
  // Book names must start with a capital or a number, so "mark 5 minutes" stays plain text.
  if (!/^[A-Z\d]/.test(rawName)) return null;
  const book = NAMES.get(rawName.replace(/\s+/g, ' ').toLowerCase());
  if (!book) return null;
  let chapter = Number(first);
  let verseStart = second ? Number(second) : null;
  let verseEnd = third ? Number(third) : null;
  // One-chapter books: "Jude 3" means verse 3.
  if (book.chapters === 1 && verseStart === null) {
    verseStart = chapter;
    chapter = 1;
  }
  if (chapter < 1 || chapter > book.chapters) return null;
  if (verseStart !== null && verseStart < 1) return null;
  if (verseEnd !== null && (verseStart === null || verseEnd < verseStart)) verseEnd = null;
  const name = book.id === 'PSA' ? 'Psalm' : book.name;
  const verses = verseStart === null ? '' : `:${verseStart}${verseEnd ? `–${verseEnd}` : ''}`;
  const label = book.chapters === 1 ? `${name} ${verseStart ?? ''}${verseEnd ? `–${verseEnd}` : ''}`.trim() : `${name} ${chapter}${verses}`;
  return { book: book.id, bookName: name, chapter, verseStart, verseEnd, label };
}

/** Splits text into plain runs and scripture references. */
export function splitScripture(text: string): ScriptureSegment[] {
  const segments: ScriptureSegment[] = [];
  let last = 0;
  REFERENCE.lastIndex = 0;
  for (let match = REFERENCE.exec(text); match; match = REFERENCE.exec(text)) {
    const ref = toRef(match);
    if (!ref) {
      // Step past the prefix only, so a reference right after it is still found.
      REFERENCE.lastIndex = match.index + Math.max(1, match[1].length);
      continue;
    }
    const start = match.index + match[1].length;
    if (start > last) segments.push({ text: text.slice(last, start) });
    segments.push({ text: match[0].slice(match[1].length), ref });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}

/** Every distinct reference in the text, in order. */
export function findScripture(text: string): ScriptureRef[] {
  const seen = new Set<string>();
  return splitScripture(text)
    .map((segment) => segment.ref)
    .filter((ref): ref is ScriptureRef => Boolean(ref) && !seen.has(ref!.label) && Boolean(seen.add(ref!.label)));
}

export type Passage = {
  ref: ScriptureRef;
  translation: string;
  verses: { number: number; text: string }[];
};

/** Versions readers can choose in the app. All are free to use. */
export const BIBLE_VERSIONS = [
  { id: 'eng_kjv', short: 'KJV', name: 'King James Version' },
  { id: 'BSB', short: 'BSB', name: 'Berean Standard Bible' },
  { id: 'ENGWEBP', short: 'WEB', name: 'World English Bible' },
  { id: 'eng_asv', short: 'ASV', name: 'American Standard Version' },
  { id: 'eng_bbe', short: 'BBE', name: 'Bible in Basic English' },
  { id: 'eng_ylt', short: 'YLT', name: 'Young’s Literal Translation' },
] as const;

export type BibleVersionId = (typeof BIBLE_VERSIONS)[number]['id'];

/**
 * The translations a day's Scripture can be quoted in. All are free to use:
 * public domain or openly licensed, and complete Bibles.
 */
export const QUOTE_VERSIONS = [
  { id: 'KJV', name: 'King James Version', language: 'English' },
  { id: 'WEB', name: 'World English Bible', language: 'English' },
  { id: 'BSB', name: 'Berean Standard Bible', language: 'English' },
  { id: 'ASV', name: 'American Standard Version', language: 'English' },
  { id: 'NET', name: 'NET Bible', language: 'English' },
  { id: 'LEB', name: 'Lexham English Bible', language: 'English' },
  { id: 'LSV', name: 'Literal Standard Version', language: 'English' },
  { id: 'FBV', name: 'Free Bible Version', language: 'English' },
  { id: 'BBE', name: 'Bible in Basic English', language: 'English' },
  { id: 'YLT', name: 'Young’s Literal Translation', language: 'English' },
  { id: 'DBY', name: 'Darby Translation', language: 'English' },
  { id: 'RV', name: 'Revised Version', language: 'English' },
  { id: 'GNV', name: 'Geneva Bible 1599', language: 'English' },
  { id: 'DRA', name: 'Douay-Rheims 1899', language: 'English' },
  { id: 'WBS', name: 'Webster Bible', language: 'English' },
  { id: 'YOR', name: 'Yoruba Bible', language: 'Nigerian languages' },
  { id: 'IBO', name: 'Igbo Bible', language: 'Nigerian languages' },
  { id: 'HAU', name: 'Hausa Contemporary Bible', language: 'Nigerian languages' },
] as const;

/** The version the admin uses, and the app's starting choice. */
export const DEFAULT_TRANSLATION: BibleVersionId = 'eng_kjv';
const API = 'https://bible.helloao.org/api';
const chapters = new Map<string, Promise<unknown>>();

type ChapterJson = {
  translation: { englishName?: string; name?: string };
  chapter: { content: { type: string; number?: number; content?: unknown[] }[] };
};

const verseText = (parts: unknown[] = []) =>
  parts
    .map((part) => (typeof part === 'string' ? part : part && typeof part === 'object' && 'text' in part ? String((part as { text: unknown }).text) : ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+([,.;:!?’”])/g, '$1')
    .trim();

/** The verses of a reference (the whole chapter when no verse is given). */
export async function fetchPassage(ref: ScriptureRef, translation = DEFAULT_TRANSLATION): Promise<Passage> {
  const key = `${translation}/${ref.book}/${ref.chapter}`;
  let request = chapters.get(key);
  if (!request) {
    request = fetch(`${API}/${translation}/${ref.book}/${ref.chapter}.json`).then((response) => {
      if (!response.ok) throw new Error(`The passage could not be loaded (${response.status}).`);
      return response.json();
    });
    chapters.set(key, request);
    request.catch(() => chapters.delete(key));
  }
  const data = (await request) as ChapterJson;
  const start = ref.verseStart ?? 1;
  const end = ref.verseEnd ?? ref.verseStart ?? Number.POSITIVE_INFINITY;
  const verses = data.chapter.content
    .filter((item) => item.type === 'verse' && typeof item.number === 'number' && item.number >= start && item.number <= end)
    .map((item) => ({ number: item.number as number, text: verseText(item.content) }));
  if (!verses.length) throw new Error(`${ref.label} was not found.`);
  return { ref, translation: data.translation.englishName ?? data.translation.name ?? translation, verses };
}
