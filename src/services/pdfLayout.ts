export type TimetableColumn = 'date' | 'day' | 'subject' | 'chapter' | 'test';
type SubjectColumn = `subject:${string}`;
type Column = TimetableColumn | SubjectColumn;
export type TimetableCells = Partial<Record<Column, string>>;

interface Fragment {
  x: number;
  y: number;
  width: number;
  text: string;
}

interface ColumnPosition {
  column: Column;
  x: number;
}

const ROW_TOLERANCE = 2.5;
const WRAP_TOLERANCE = 24;

export function timetableColumn(label: string): TimetableColumn | undefined {
  const text = label.trim().toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (/^(?:test )?date[sz]?$/.test(text)) return 'date';
  if (/^(?:week\s*)?days?$/.test(text)) return 'day';
  if (/^subjects?$/.test(text)) return 'subject';
  if (/^(?:chapters?|topics?|syllabus|portions?)(?:\b.*)?$/.test(text)) return 'chapter';
  if (/^(?:tests?|test\s+(?:day|name|type|details)|type|assessment)$/.test(text)) return 'test';
}

export function timetableHeadings(labels: string[], subjectHeading: (label: string) => string | undefined) {
  const standard = labels.map(timetableColumn);
  if (!standard.includes('date')) return [];
  if (standard.includes('subject') && (standard.includes('chapter') || standard.includes('test'))) return standard;
  const headings = labels.map((label, index): Column | undefined => {
    const subject = subjectHeading(label);
    return subject ? `subject:${subject}` : standard[index];
  });
  const subjects = new Set(headings.filter((heading) => heading?.startsWith('subject:')));
  return subjects.size >= 2 ? headings : [];
}

export function readTimetablePage(
  fragments: Fragment[], subjectHeading: (label: string) => string | undefined,
  previousColumns: ColumnPosition[] = [], rowTolerance = ROW_TOLERANCE,
) {
  const lines: Fragment[][] = [];
  for (const fragment of fragments.sort((a, b) => a.y - b.y)) {
    const line = lines[lines.length - 1];
    if (line && fragment.y - line[0].y <= rowTolerance) line.push(fragment);
    else lines.push([fragment]);
  }

  for (const line of lines) line.sort((a, b) => a.x - b.x);
  const textLines = lines.map(joinNearbyFragments);

  const headers = textLines.map((line) => {
    const headings = timetableHeadings(line.map(({ text }) => text), subjectHeading);
    return line.flatMap(({ x }, index) => {
      const column = headings[index];
      return column ? [{ column, x }] : [];
    });
  });

  const firstHeader = headers.findIndex((entry) => entry.length > 0);
  const rows: TimetableCells[] = [];
  const serialized: string[] = [];
  let columns = previousColumns;
  let lastDataY: number | undefined;
  const serializeHeader = () => columns.map(({ column }) => column.replace(/^subject:/, '')).join(' | ');
  if (firstHeader < 0 && columns.length) serialized.push(serializeHeader());
  for (const [lineIndex, spans] of textLines.entries()) {
    const header = headers[lineIndex];
    if (header.length) {
      const nextHeader = headers.findIndex((entry, index) => index > lineIndex && entry.length > 0);
      const block = textLines.slice(lineIndex + 1, nextHeader < 0 ? undefined : nextHeader);
      // Complete rows give true left edges when the column headings are centered.
      const dateIndex = header.findIndex(({ column }) => column === 'date');
      const complete = block.flatMap((line) => {
        const date = line.findIndex(({ text }) => /^\s*\d{1,4}[ .\/-]/.test(text));
        const cells = date >= dateIndex ? line.slice(date - dateIndex) : [];
        return cells.length === header.length ? [cells] : [];
      });
      columns = header.map((column, index) => {
        const left = index === 0 ? -Infinity : (header[index - 1].x + column.x) / 2;
        const right = index + 1 === header.length ? Infinity : (column.x + header[index + 1].x) / 2;
        const starts = complete.length ? complete.map((line) => line[index].x) : block.flatMap((line) => {
          const first = line.find((span) => span.x >= left && span.x < right);
          return first ? [first.x] : [];
        });
        starts.sort((a, b) => a - b);
        return starts.length ? { ...column, x: Math.min(column.x, starts[Math.floor(starts.length / 2)]) } : column;
      });
      serialized.push(serializeHeader());
      lastDataY = undefined;
      continue;
    }
    if (!columns.length || (firstHeader >= 0 && lineIndex < firstHeader)) continue;

    const buckets = new Map<Column, Fragment[]>();
    for (const fragment of lines[lineIndex]) {
      if (fragment.x + fragment.width < columns[0].x - 15) continue;
      let index = 0;
      while (index + 1 < columns.length && fragment.x >= columns[index + 1].x - 8) index++;
      const { column } = columns[index];
      const bucket = buckets.get(column) ?? [];
      bucket.push(fragment);
      buckets.set(column, bucket);
    }
    const cells: TimetableCells = columns.some(({ column }) => column === 'test') ? { test: '' } : {};
    for (const [column, bucket] of buckets) {
      cells[column] = joinNearbyFragments(bucket).map(({ text }) => text.trim()).join(' ');
    }
    if (cells.date || cells.subject || (lastDataY !== undefined && spans[0].y - lastDataY <= Math.max(WRAP_TOLERANCE, rowTolerance * 5))) {
      rows.push(cells);
      serialized.push(columns.map(({ column }) => cells[column] ?? '').join(' | '));
      lastDataY = spans[0].y;
    }
  }
  const rawText = rows.length ? serialized.join('\n') : textLines.map((line) => line.map(({ text }) => text.trim()).join(' | ')).join('\n');
  return { columns, rows, rawText };
}

function joinNearbyFragments(line: Fragment[]) {
  const spans: Fragment[] = [];
  for (const fragment of line) {
    const last = spans[spans.length - 1];
    const gap = last ? fragment.x - (last.x + last.width) : Infinity;
    if (last && gap < 8) {
      last.text += gap > 0.7 || /\s$/.test(last.text) || /^\s/.test(fragment.text)
        ? ' ' + fragment.text.trim() : fragment.text;
      last.width = Math.max(last.width, fragment.x + fragment.width - last.x);
    } else {
      spans.push({ ...fragment });
    }
  }
  return spans;
}
