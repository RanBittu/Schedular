import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker, PSM, type Page } from 'tesseract.js';
import type { ScheduleAi } from '@/services/ai';
import { plainText } from '@/utils/plainText';
import { readTimetablePage, timetableHeadings, type TimetableCells } from './pdfLayout';
import { ParsedScheduleRow } from '@/types/scheduler';
import { addDays, getDayName, getWeekDates, isIsoCalendarDate, toIsoDate } from '@/utils/dateUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  rows: ParsedScheduleRow[];
  rawText: string;
  method: 'ai' | 'ai-vision' | 'ocr-ai' | 'ocr-heuristic' | 'heuristic';
  warning?: string;
}

type ProgressCallback = (message: string) => void;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

type Layout = ReturnType<typeof readTimetablePage>;
const maxOcrPixels = 8_000_000;
const maxOcrEdge = 4096;

function boundedOcrScale(width: number, height: number, preferred: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('This file has invalid page dimensions.');
  }
  return Math.min(preferred, Math.sqrt(maxOcrPixels / (width * height)), maxOcrEdge / Math.max(width, height));
}

async function createOcrWorker(onProgress?: ProgressCallback) {
  const worker = await createWorker('eng+hin', 1, {
    logger: (message) => {
      if (message.status === 'recognizing text' && typeof message.progress === 'number') {
        onProgress?.(`Recognizing timetable text (${Math.round(message.progress * 100)}%)…`);
      }
    },
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    return worker;
  } catch (error) {
    await worker.terminate();
    throw error;
  }
}

function readOcrLayout(data: Page, columns?: Layout['columns'], scale?: number): Layout {
  const words = (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap(
    (paragraph) => paragraph.lines.flatMap((line) => line.words.filter(({ text }) => /[\p{L}\p{N}]/u.test(text) || /^[-–—]$/.test(text))),
  ));
  const heights = words.map(({ bbox }) => bbox.y1 - bbox.y0).sort((a, b) => a - b);
  const height = heights[Math.floor(heights.length / 2)] || 9;
  const unit = scale ?? height / 9;
  const fragments = words.map(({ text, bbox }) => ({
    text,
    x: bbox.x0 / unit,
    y: (bbox.y0 + bbox.y1) / (2 * unit),
    width: (bbox.x1 - bbox.x0) / unit,
  }));
  const layout = readTimetablePage(fragments, readSubjectHeading, columns, Math.max(2.5, height / (unit * 2)));
  if (!layout.columns.length || !layout.rows.length) return { ...layout, rawText: data.text.trim() };
  return layout;
}

function prepareTimetableContrast(context: CanvasRenderingContext2D, width: number, height: number) {
  if (width * height > maxOcrPixels) return;
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const darkColumns = new Uint32Array(width);
  const darkRows = new Uint8Array(height);
  let darkRun = 0;
  let hasDarkBand = false;
  for (let y = 0; y < height; y++) {
    let dark = 0;
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const light = (data[index] * 54 + data[index + 1] * 183 + data[index + 2] * 19) >> 8;
      data[index] = light;
      if (light < 160) {
        dark++;
        darkColumns[x]++;
      }
    }
    darkRows[y] = Number(dark > width * 0.72);
    if (darkRows[y]) darkRun++;
    else {
      if (darkRun >= 8 && darkRun <= height * 0.15 && y < height / 2) hasDarkBand = true;
      darkRun = 0;
    }
  }
  if (!hasDarkBand) return;

  // Flatten coloured timetable rows and invert light text in dark headings before OCR.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const ink = darkColumns[x] <= height * 0.6 && (data[index] < 175) !== Boolean(darkRows[y]);
      data[index] = data[index + 1] = data[index + 2] = ink ? 0 : 255;
    }
  }
  context.putImageData(image, 0, 0);
}

async function readPdfLayouts(pdf: pdfjsLib.PDFDocumentProxy, onProgress?: ProgressCallback) {
  const layouts: Layout[] = [];
  let columns: Layout['columns'] = [];
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let scannedPages = 0;
  let skippedPages = 0;
  try {
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const fragments = items.flatMap((item) => {
        if (!('str' in item) || !item.str.trim()) return [];
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        return [{ x, y, width: item.width, text: item.str }];
      });
      let layout = readTimetablePage(fragments, readSubjectHeading, columns);
      if (fragments.map(({ text }) => text).join('').replace(/\s/g, '').length < 20) {
        // Reuse one worker and keep the existing browser OCR page limit.
        if (scannedPages >= 10) {
          skippedPages++;
          continue;
        }
        scannedPages++;
        onProgress?.(`Reading scanned page ${number} of ${pdf.numPages}…`);
        worker ??= await createOcrWorker(onProgress);
        const scale = boundedOcrScale(viewport.width, viewport.height, 2);
        const scan = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(scan.width));
        canvas.height = Math.max(1, Math.floor(scan.height));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Browser OCR could not open the scanned page.');
        try {
          await page.render({ canvasContext: context, viewport: scan, background: '#fff' }).promise;
          prepareTimetableContrast(context, canvas.width, canvas.height);
          const { data } = await worker.recognize(canvas, undefined, { blocks: true });
          layout = readOcrLayout(data, columns, scale);
        } finally {
          canvas.width = canvas.height = 0;
        }
      }
      columns = layout.columns;
      layouts.push(layout);
    }
  } finally {
    await worker?.terminate();
  }
  return { layouts, scannedPages, skippedPages };
}

async function readImageLayout(file: File, onProgress?: ProgressCallback) {
  onProgress?.('Starting browser OCR…');
  const worker = await createOcrWorker(onProgress);
  try {
    const bitmap = typeof createImageBitmap === 'function' ? await createImageBitmap(file).catch(() => null) : null;
    const canvas = bitmap && document.createElement('canvas');
    try {
      const context = canvas && canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      if (context && canvas && bitmap) {
        const scale = boundedOcrScale(bitmap.width, bitmap.height, 1);
        canvas.width = Math.max(1, Math.floor(bitmap.width * scale));
        canvas.height = Math.max(1, Math.floor(bitmap.height * scale));
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        prepareTimetableContrast(context, canvas.width, canvas.height);
      }
      const { data } = await worker.recognize(context && canvas ? canvas : file, undefined, { blocks: true });
      return readOcrLayout(data);
    } finally {
      bitmap?.close();
      if (canvas) canvas.width = canvas.height = 0;
    }
  } finally {
    await worker.terminate();
  }
}

function cleanTopicName(rawTopic: string, isTest: boolean, fallbackSubject = 'Study'): string {
  let cleaned = plainText(rawTopic);
  if (isTest || fallbackSubject === 'IT-402') cleaned = cleaned
    // Remove trailing type markers like "| Test", "- Test", "(Test)", "[Test]", or trailing standalone "Test" / "Mock Test" / "Unit Test" / "Study"
    .replace(/\s*[\(\[]\s*(?:mock\s+test|unit\s+test|test|study)\s*[\)\]]\s*$/i, '')
    .replace(/(?:\s*[\|–\-:]\s*|\s+)(?:mock\s+test|unit\s+test|test|study)\s*$/i, '');
  cleaned = cleaned.replace(/^[\s\-–:|•]+|[\s\-–:|•]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) {
    cleaned = isTest ? `${fallbackSubject} Assessment` : 'Chapter Revision';
  }
  return cleaned;
}

function mapAiRows(response: unknown): ParsedScheduleRow[] {
  if (!Array.isArray(response)) return [];
  return response.flatMap((row, index) => {
    if (!row || typeof row.date !== 'string' || typeof row.topic !== 'string' ||
      !row.topic.trim() || typeof row.is_test !== 'boolean') return [];
    const date = normalizeDateString(row.date);
    if (!date || !isIsoCalendarDate(date)) return [];
    const subject = typeof row.subject === 'string' ? row.subject : 'General';
    const entry = normalizeTimetableRow(date, subject, row.topic, '', row.is_test, `pdf-ai-${index}`);
    return entry ? [entry] : [];
  });
}

interface SubjectRule {
  pattern: RegExp;
  canonical: string;
}

const SUBJECT_RULES: SubjectRule[] = [
  { pattern: /\b2nd\s*lang(?:uage)?(?:\s*[-–:]?\s*hindi)?\b/i, canonical: 'HINDI' },
  { pattern: /\btelugu\b/i, canonical: 'Telugu' },
  { pattern: /\b(social\s+science|social\s+studies|social|s\.?\s*st\.?|sst)\b/i, canonical: 'Social Science' },
  { pattern: /\b(computer\s+science|computer\s+applications|comp\.?\s*sci\.?)\b/i, canonical: 'Computer Science' },
  { pattern: /\b(information\s+technology|it[\s-]*402)\b/i, canonical: 'IT-402' },
  { pattern: /\b(artificial\s+intelligence)\b/i, canonical: 'Artificial Intelligence' },
  { pattern: /\b(mathematics|maths|math)\b/i, canonical: 'Maths' },
  { pattern: /\b(general\s+science|science|sci)\b/i, canonical: 'Science' },
  { pattern: /\b(physics|phy)\b/i, canonical: 'Physics' },
  { pattern: /\b(chemistry|chem)\b/i, canonical: 'Chemistry' },
  { pattern: /\b(biology|bio)\b/i, canonical: 'Biology' },
  { pattern: /\b(english|eng)\b/i, canonical: 'English' },
  { pattern: /\b(hindi)\b/i, canonical: 'Hindi' },
  { pattern: /\b(sanskrit)\b/i, canonical: 'Sanskrit' },
  { pattern: /\b(history|hist)\b/i, canonical: 'History' },
  { pattern: /\b(geography|geog)\b/i, canonical: 'Geography' },
  { pattern: /\b(political\s+science|pol\.?\s*sci\.?)\b/i, canonical: 'Political Science' },
  { pattern: /\b(civics)\b/i, canonical: 'Civics' },
  { pattern: /\b(economics|econ|eco)\b/i, canonical: 'Economics' },
  { pattern: /\b(accountancy|accounts|acc)\b/i, canonical: 'Accountancy' },
  { pattern: /\b(business\s+studies|b\.?\s*st\.?)\b/i, canonical: 'Business Studies' },
  { pattern: /\b(environmental\s+studies|evs)\b/i, canonical: 'EVS' },
  { pattern: /\b(cs)\b/i, canonical: 'Computer Science' },
  { pattern: /\b(it)\b/i, canonical: 'IT-402' },
];

function readSubjectHeading(label: string): string | undefined {
  const text = label.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (/^en$/i.test(text)) return 'English';
  if (/^socia$/i.test(text)) return 'Social Science';
  if (/^(?:2nd\s+lang(?:uage)?\s*[-–:]?\s*)?telu(?:gu)?$/i.test(text)) return 'Telugu';
  if (/^(?:(?:it|17)[\s-]*402(?:\s+.*)?|02\s+\(?weekly)$/i.test(text)) return 'IT-402';
  const match = findEarliestSubjectMatch(text);
  if (match?.matchedText.toLowerCase() === text.toLowerCase()) return match.canonical;
}

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const WEEKDAY_TOKENS: Record<string, number> = {
  monday: 0,
  mon: 0,
  tuesday: 1,
  tue: 1,
  tues: 1,
  wednesday: 2,
  wed: 2,
  thursday: 3,
  thu: 3,
  thur: 3,
  thurs: 3,
  friday: 4,
  fri: 4,
  saturday: 5,
  sat: 5,
  sunday: 6,
  sun: 6,
};

function normalizeDateString(input: string): string | null {
  const normalized = readDate(input.replace(/(?<=\d)\s*([./-])\s*(?=\d)/g, '$1'));
  return normalized && isIsoCalendarDate(normalized) ? normalized : null;
}

function readDate(input: string): string | null {
  const trimmed = input.trim();
  const makeDate = (year: number, month: number, day: number) =>
    `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  // YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = trimmed.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
  const dmyMatch = trimmed.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const [day, month] = second > 12 && first <= 12 ? [second, first] : [first, second];
    return `${dmyMatch[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // DD/MM/YY, DD-MM-YY, DD.MM.YY
  const dmyShortYear = trimmed.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})\b/);
  if (dmyShortYear) {
    const first = Number(dmyShortYear[1]);
    const second = Number(dmyShortYear[2]);
    const [day, month] = second > 12 && first <= 12 ? [second, first] : [first, second];
    return `20${dmyShortYear[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(
      2,
      '0'
    )}`;
  }

  // 26 Nov 2026 | 26-Nov-2026 | 26 Nov 26 | 26 Nov
  const dmText = trimmed.match(
    /\b(\d{1,2})[\s,-]+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:[\s,-]+(\d{2,4}))?\b/i
  );
  if (dmText) {
    const day = Number(dmText[1]);
    const month = MONTHS[dmText[2].toLowerCase()];
    const rawYear = dmText[3];
    const year = rawYear
      ? rawYear.length === 2
        ? 2000 + Number(rawYear)
        : Number(rawYear)
      : new Date().getFullYear();
    return makeDate(year, month + 1, day);
  }

  // Nov 26, 2026 | Nov 26
  const mdText = trimmed.match(
    /\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)[\s,-]+(\d{1,2})(?:[\s,-]+(\d{2,4}))?\b/i
  );
  if (mdText) {
    const month = MONTHS[mdText[1].toLowerCase()];
    const day = Number(mdText[2]);
    const rawYear = mdText[3];
    const year = rawYear
      ? rawYear.length === 2
        ? 2000 + Number(rawYear)
        : Number(rawYear)
      : new Date().getFullYear();
    return makeDate(year, month + 1, day);
  }

  // DD/MM or DD-MM (without year, e.g., 26/11)
  const dmNoYear = trimmed.match(/\b(\d{1,2})[-/](\d{1,2})\b/);
  if (dmNoYear) {
    const first = Number(dmNoYear[1]);
    const second = Number(dmNoYear[2]);
    if (first >= 1 && first <= 31 && second >= 1 && second <= 12) {
      return makeDate(new Date().getFullYear(), second, first);
    }
  }

  return null;
}

function normalizeSubject(raw: string): string {
  const trimmed = cleanTimetableText(raw);
  if (!trimmed) return 'General';

  for (const rule of SUBJECT_RULES) {
    if (rule.pattern.test(trimmed)) {
      return rule.canonical;
    }
  }
  return trimmed;
}

function cleanTimetableText(value: string): string {
  return plainText(value).replace(/\*/g, '').replace(/[([]\s*(?:geo|eco|his|pol|civ)\.?\s*[)\]]/gi, '')
    .replace(/\s+/g, ' ').trim();
}

const testSignal = /\b(?:test|exam|quiz|mock|assessment|evaluation|viva|dpt)\b/i;
const nonTestValue = /^(?:[-–—]+|n\/?a|nil|none|study|revision|practice|no test)$/i;

function normalizeTimetableRow(
  date: string, rawSubject: string, rawChapter: string, rawTest: string, isTest: boolean, tempId: string,
): ParsedScheduleRow | null {
  if (/\btelugu\b/i.test(rawSubject)) return null;
  const subject = normalizeSubject(rawSubject);
  let chapter = cleanTimetableText(rawChapter);
  let test = cleanTimetableText(rawTest);
  if (/^buffer\b/i.test(chapter) || /^buffer\b/i.test(test) || /^buffer$/i.test(subject)) return null;

  const unfiltered = [chapter, test].join(' ');
  const scoredObjective = /\bobjective\s+tests?\s*[-–—:]?\s*\d+\s*marks?\b/i.test(unfiltered);
  const noise = /\b(?:no\s+objective\s+tests?|(?:hindi(?:\s*(?:&|and|\/)\s*english)?|english)\s+objective\s+tests?)\b/gi;
  chapter = chapter.replace(noise, '').trim();
  test = test.replace(noise, '').trim();
  if (!scoredObjective && /^(?:hindi|english)$/i.test(subject)) {
    const languageObjective = /\bobjective\s+tests?\b/gi;
    chapter = chapter.replace(languageObjective, '').trim();
    test = test.replace(languageObjective, '').trim();
  }

  const removedNoise = unfiltered !== [chapter, test].join(' ');
  chapter = chapter.replace(/^[\s:|–—-]+|[\s:|–—-]+$/g, '');
  test = test.replace(/^[\s:|–—-]+|[\s:|–—-]+$/g, '');
  if (nonTestValue.test(test)) test = '';
  const combined = [chapter, test].filter(Boolean).join(' — ');
  if (!combined && (!isTest || removedNoise)) return null;
  const grand = /\bgrand\s+tests?\b/i.test(combined);
  const itObjective = subject === 'IT-402' && !scoredObjective && /\b(?:objective(?:\s+tests?)?|dpt\s*[-–]?\s*20)\b/i.test(combined);
  const testDay = grand || itObjective || Boolean(test) || (isTest && !removedNoise);
  const detail = subject === 'IT-402' ? combined.replace(/\s*[-–—|:]?\s+tests?$/i, '') : combined;
  const topic = grand ? `GRAND TEST 3 - ${subject}`
    : itObjective ? 'DPT-20 Marks'
    : cleanTopicName(test && /^tests?$/i.test(test) && chapter ? chapter : detail, testDay, subject);
  return { tempId, date, day: getDayName(date), subject, topic, is_test: testDay };
}

function parseTimetableCells(rows: TimetableCells[]): ParsedScheduleRow[] {
  const entries: { date: string; subject: string; chapter: string; test?: string }[] = [];
  const subjectEntries = new Map<string, (typeof entries)[number]>();
  let date = '';
  let last: (typeof entries)[number] | undefined;
  for (const row of rows) {
    const dateText = row.date ?? '';
    const rowDate = normalizeDateString(dateText);
    if (rowDate || /^\d/.test(dateText) || /^day\s*[-–]?\s*\d/i.test(row.day ?? '')) {
      date = rowDate ?? '';
      last = undefined;
      subjectEntries.clear();
    }
    if (!date) continue;
    for (const [column, value] of Object.entries(row)) {
      if (!column.startsWith('subject:') || !value || /^(?:[-–—]+|n\/?a|nil|none)$/i.test(value.trim())) continue;
      const subject = column.slice('subject:'.length);
      const current = subjectEntries.get(subject);
      if (current) current.chapter += ` ${value}`;
      else {
        const entry = { date, subject, chapter: value };
        subjectEntries.set(subject, entry);
        entries.push(entry);
      }
    }
    if (row.subject) {
      last = { date, subject: row.subject, chapter: row.chapter ?? '', test: row.test };
      entries.push(last);
    } else if (last && !rowDate && !row.day) {
      if (row.chapter) last.chapter = [last.chapter, row.chapter].filter(Boolean).join(' ');
      if (row.test) last.test = [last.test, row.test].filter(Boolean).join(' ');
    }
  }
  return entries.flatMap(({ date, subject, chapter, test }, index) => {
    const row = normalizeTimetableRow(date, subject, chapter, test ?? '', test === undefined && testSignal.test(chapter), `pdf-table-${index}`);
    return row ? [row] : [];
  });
}

function parseDelimitedTimetable(rawText: string): ParsedScheduleRow[] | undefined {
  const rows: TimetableCells[] = [];
  let columns: ReturnType<typeof timetableHeadings> = [];
  for (const line of rawText.split(/\r?\n/)) {
    const fields = line.split(/[|\t]/).map((value) => value.trim());
    if (fields.length < 2) continue;
    const header = timetableHeadings(fields, readSubjectHeading);
    if (header.length) {
      columns = header;
      continue;
    }
    if (!columns.length) continue;
    const cells: TimetableCells = {};
    columns.forEach((column, index) => { if (column) cells[column] = fields[index] ?? ''; });
    rows.push(cells);
  }
  return columns.length ? parseTimetableCells(rows) : undefined;
}

function findEarliestSubjectMatch(
  text: string
): { canonical: string; matchedText: string; index: number } | null {
  let best: { canonical: string; matchedText: string; index: number } | null = null;

  for (const rule of SUBJECT_RULES) {
    const match = rule.pattern.exec(text);
    if (!match || match.index === undefined) continue;

    if (
      !best ||
      match.index < best.index ||
      (match.index === best.index && match[0].length > best.matchedText.length)
    ) {
      best = {
        canonical: rule.canonical,
        matchedText: match[0],
        index: match.index,
      };
    }
  }

  return best;
}

function extractInlineSubjectAndTopic(text: string): {
  subject: string;
  rawTopic: string;
  matched: boolean;
} {
  const cleaned = text.replace(/^[\s\-–:|•]+|[\s\-–:|•]+$/g, '').trim();
  if (!cleaned) {
    return { subject: 'General', rawTopic: '', matched: false };
  }

  // 1. Explicit "Subject: Topic" or "Subject - Topic" prefix
  const prefixMatch = cleaned.match(/^([^:–\-]{2,32}?)\s*[:–\-]\s+(.+)$/);
  if (prefixMatch) {
    const left = prefixMatch[1].trim();
    const right = prefixMatch[2].trim();
    const knownLeft = findEarliestSubjectMatch(left);
    if (knownLeft) {
      return { subject: knownLeft.canonical, rawTopic: right, matched: true };
    }
    // Short 1-3 word subject label before colon/dash (e.g., "French: Leçon 2")
    if (left.split(/\s+/).length <= 3 && !/\b(chapter|unit|lesson|ch)\b/i.test(left)) {
      return { subject: left, rawTopic: right, matched: true };
    }
  }

  // 2. Earliest matching subject keyword in the line
  const match = findEarliestSubjectMatch(cleaned);
  if (match) {
    const before = cleaned.slice(0, match.index).trim();
    const after = cleaned.slice(match.index + match.matchedText.length).trim();
    const combinedTopic = [before, after].filter(Boolean).join(' ');
    return { subject: match.canonical, rawTopic: combinedTopic, matched: true };
  }

  return { subject: 'General', rawTopic: cleaned, matched: false };
}

function isPureDateCell(cell: string): boolean {
  const iso = normalizeDateString(cell);
  if (!iso) return false;
  const remainder = cell
    .replace(/\b20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, '')
    .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.](?:20)?\d{2}\b/g, '')
    .replace(/\b\d{1,2}[-/]\d{1,2}\b/g, '')
    .replace(
      /\b(\d{1,2}[\s,-]+)?(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)([\s,-]+\d{1,2})?([\s,-]+(?:20)?\d{2,4})?\b/gi,
      ''
    )
    .replace(/[\s,]+/g, '');
  return remainder.length === 0;
}

function isPureWeekdayCell(cell: string): boolean {
  return /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)$/i.test(
    cell.trim()
  );
}

function isPureTypeCell(cell: string): boolean {
  return /^(test|exam|quiz|mock|mock\s+test|unit\s+test|assessment|evaluation|study|revision|lecture|class|practice)$/i.test(
    cell.trim()
  );
}

/**
 * Deterministic client-side parser for tabular, OCR, or line-based study schedules.
 */
function parseScheduleHeuristically(rawText: string, requireDate = false): ParsedScheduleRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  const rows: ParsedScheduleRow[] = [];
  const weekDates = getWeekDates(new Date());
  let rollingDateIndex = 0;
  let lastSeenDate: string | null = null;

  for (const line of lines) {
    // Skip obvious table headers
    if (
      /^(date\s*[|\t ]*day|sr\.?\s*no|schedule|study\s+plan|time\s*table|syllabus|s\.?\s*no)/i.test(
        line
      ) &&
      !normalizeDateString(line)
    ) {
      continue;
    }

    if (/\btelugu\b|\bbuffer\b/i.test(line)) continue;
    const detectedDate = normalizeDateString(line);
    if (!detectedDate && readDate(line)) continue;
    if (detectedDate) {
      lastSeenDate = detectedDate;
    }

    const weekdayMatch = line.match(
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b/i
    );
    const detectedWeekdayDate = weekdayMatch
      ? weekDates[WEEKDAY_TOKENS[weekdayMatch[1].toLowerCase()]]
      : null;

    const isTest = /\b(test|exam|quiz|mock|assessment|evaluation|unit\s*test|viva)\b/i.test(
      line
    );

    const hasColumns = /\||\t/.test(line);
    let subjectName = 'General';
    let rawTopic = '';
    let hasSubjectSignal = false;

    if (hasColumns) {
      const cells = line
        .split(/\s*\|\s*|\t+/)
        .map((c) => c.trim())
        .filter(Boolean);

      const contentCells = cells.filter(
        (cell) => !isPureDateCell(cell) && !isPureWeekdayCell(cell) && !isPureTypeCell(cell)
      );

      if (contentCells.length >= 2) {
        const firstMatch = findEarliestSubjectMatch(contentCells[0]);
        const secondMatch = findEarliestSubjectMatch(contentCells[1]);

        if (!firstMatch && secondMatch) {
          subjectName = secondMatch.canonical;
          rawTopic = [contentCells[0], ...contentCells.slice(2)].join(' — ');
        } else {
          subjectName = firstMatch ? firstMatch.canonical : normalizeSubject(contentCells[0]);
          rawTopic = contentCells.slice(1).join(' — ');
        }
        hasSubjectSignal = true;
      } else if (contentCells.length === 1) {
        const inline = extractInlineSubjectAndTopic(contentCells[0]);
        subjectName = inline.subject;
        rawTopic = inline.rawTopic;
        hasSubjectSignal = inline.matched;
      }
    } else {
      // Strip dates and weekdays first before extracting subject & topic
      const stripped = line
        .replace(/\b20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, '')
        .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.](?:20)?\d{2}\b/g, '')
        .replace(/\b\d{1,2}[-/]\d{1,2}\b/g, '')
        .replace(
          /\b(\d{1,2}[\s,-]+)?(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)([\s,-]+\d{1,2})?([\s,-]+(?:20)?\d{2,4})?\b/gi,
          ''
        )
        .replace(
          /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b/gi,
          ''
        )
        .replace(/\s{2,}/g, ' ')
        .trim();

      const inline = extractInlineSubjectAndTopic(stripped);
      subjectName = inline.subject;
      rawTopic = inline.rawTopic;
      hasSubjectSignal = inline.matched;
    }

    // Date-only heading line (remember date for following subject lines)
    if (detectedDate && !hasSubjectSignal && rawTopic.length < 4) {
      continue;
    }

    if (!detectedDate && !hasSubjectSignal && !detectedWeekdayDate) {
      continue;
    }

    if (requireDate && !lastSeenDate) continue;
    const isoDate =
      detectedDate ??
      (requireDate ? lastSeenDate : detectedWeekdayDate) ??
      lastSeenDate ??
      toIsoDate(addDays(new Date(), rollingDateIndex++));

    const row = normalizeTimetableRow(isoDate, subjectName, rawTopic, '', isTest, `pdf-heur-${rows.length}`);
    if (row) rows.push(row);
  }

  return rows;
}

export const MAX_AI_FILE_BYTES = 4_000_000;

export async function extractScheduleFromFile(file: File, onProgress?: ProgressCallback): Promise<PdfExtractionResult> {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!isPdf && !isImage) throw new Error('Choose a PDF or a timetable image.');

  let layouts: Layout[];
  let scannedPages = 0;
  let skippedPages = 0;
  if (isPdf) {
    onProgress?.('Reading PDF structure…');
    const loadingTask = pdfjsLib.getDocument({
      data: await file.arrayBuffer(), useSystemFonts: true, isEvalSupported: false, maxImageSize: 32_000_000,
    });
    try {
      ({ layouts, scannedPages, skippedPages } = await readPdfLayouts(await loadingTask.promise, onProgress));
    } finally {
      await loadingTask.destroy();
    }
  } else {
    layouts = [await readImageLayout(file, onProgress)];
    scannedPages = 1;
  }

  const rows: ParsedScheduleRow[] = [];
  let table: TimetableCells[] = [];
  for (const layout of layouts) {
    if (layout.rows.length) {
      table.push(...layout.rows);
    } else if (layout.rawText) {
      rows.push(...parseTimetableCells(table), ...parseScheduleHeuristically(layout.rawText, true));
      table = [];
    }
  }
  rows.push(...parseTimetableCells(table));
  const rawText = layouts.map((layout) => layout.rawText).filter(Boolean).join('\n\n');
  const warning = [
    scannedPages > 0 && 'Review dates, subjects, and topics read by OCR.',
    skippedPages > 0 && `Browser OCR reads up to 10 scanned pages. ${skippedPages} scanned pages were skipped.`,
    !rows.length && 'No dated timetable rows were found. Check the extracted text or add rows manually.',
  ].filter(Boolean).join(' ');
  return {
    rows: rows.map((row, index) => ({ ...row, tempId: `pdf-local-${index}` })),
    rawText,
    method: scannedPages ? 'ocr-heuristic' : 'heuristic',
    warning: warning || undefined,
  };
}

export function parseScheduleText(rawText: string): PdfExtractionResult {
  return { rows: parseDelimitedTimetable(rawText) ?? parseScheduleHeuristically(rawText), rawText, method: 'heuristic' };
}

export async function extractScheduleWithAi(
  ai: ScheduleAi, rawText: string, method: PdfExtractionResult['method'], signal: AbortSignal, file?: File,
): Promise<PdfExtractionResult> {
  const text = rawText.trim();
  if (!file && text.length > 120_000) {
    throw new Error('The extracted text is too long for one AI request. Edit it to the section you want to import.');
  }
  const mimeType = file && (/\.pdf$/i.test(file.name) ? 'application/pdf' : file.type ||
    (/\.jpe?g$/i.test(file.name) ? 'image/jpeg' : /\.webp$/i.test(file.name) ? 'image/webp' : 'image/png'));
  const input = file && mimeType
    ? { data: arrayBufferToBase64(await file.arrayBuffer()), mimeType }
    : { text };
  signal.throwIfAborted();
  const rows = mapAiRows(await ai.extract(input, signal));
  if (!rows.length) throw new Error('The AI response contained no usable rows.');
  return { rows, rawText, method: file ? 'ai-vision' : method === 'ocr-heuristic' || method === 'ocr-ai' ? 'ocr-ai' : 'ai' };
}

export function getSampleScheduleText(): string {
  const base = new Date();
  const fmt = (offset: number) => toIsoDate(addDays(base, offset));
  return [
    `Date | Day | Subject | Chapter / Topic | Type`,
    `${fmt(1)} | ${getDayName(fmt(1))} | Maths | Pair of Linear Equations — Word Problems | Study`,
    `${fmt(2)} | ${getDayName(fmt(2))} | Science | Acids, Bases and Salts — pH Scale Quiz | Test`,
    `${fmt(3)} | ${getDayName(fmt(3))} | Social Science | Federalism & Power Sharing Revision | Study`,
    `${fmt(4)} | ${getDayName(fmt(4))} | English | Letter to Editor & Reading Comprehension | Study`,
    `${fmt(5)} | ${getDayName(fmt(5))} | Hindi | Ram-Lakshman-Parshuram Samvad Mock Test | Test`,
  ].join('\n');
}
