import { jsPDF } from 'jspdf';
import type { timetableExportData } from './timetableExportData';
import { plainText } from './plainText';

type TextStyle = { bold?: boolean; size: number; color: string };
type Line = TextStyle & { text: string };

type Checklist = { title: string; metadata: string[]; filename: string; columns: string[]; rows: string[][]; columnWeights?: number[] };

export function exportTimetablePdf(data: ReturnType<typeof timetableExportData> | Checklist) {
  const { title, metadata, filename } = data;
  const headings = 'headings' in data ? data.headings : [];
  const pdf = new jsPDF({ orientation: 'landscape', format: 'a4', unit: 'pt', compress: true });
  pdf.setProperties({ title, creator: 'Scheduler.ai' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 32;
  const width = pageWidth - margin * 2;
  const bottom = pageHeight - 43;
  const body: TextStyle = { size: 9, color: '#2B2D26' };
  const bold = { ...body, bold: true };
  const muted = { ...body, size: 8, color: '#535849' };
  const scale = 3;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable.');
  const needsFallback = (text: string) => /[^\x20-\x7E\xA0-\xFF–—·]/.test(text);
  const canvasFont = ({ bold, size }: TextStyle) => (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
  const setFont = ({ bold, size, color }: TextStyle) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  };
  const measure = (text: string, style: TextStyle) => {
    if (!needsFallback(text)) {
      setFont(style);
      return pdf.getTextWidth(text);
    }
    ctx.font = canvasFont(style);
    return ctx.measureText(text).width;
  };
  const drawText = (text: string, x: number, y: number, style: TextStyle) => {
    if (!needsFallback(text)) {
      setFont(style);
      pdf.text(text, x, y);
      return;
    }
    // The browser shapes glyphs outside the PDF's built-in Latin font.
    const w = Math.ceil(measure(text, style)) + 3;
    const h = style.size * 2;
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    ctx.scale(scale, scale);
    ctx.font = canvasFont(style);
    ctx.fillStyle = style.color;
    ctx.fillText(text, 0, style.size);
    pdf.addImage(canvas, 'PNG', x, y - style.size, w, h, undefined, 'FAST');
  };
  const wrap = (text: string, maxWidth: number, style: TextStyle): Line[] => {
    const lines: Line[] = [];
    for (const paragraph of plainText(text).split(/\r?\n/)) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
        const joined = line ? line + ' ' + word : word;
        if (measure(joined, style) <= maxWidth) { line = joined; continue; }
        if (line) lines.push({ ...style, text: line });
        line = '';
        for (const char of word) {
          if (line && measure(line + char, style) > maxWidth) {
            lines.push({ ...style, text: line });
            line = '';
          }
          line += char;
        }
      }
      if (line) lines.push({ ...style, text: line });
    }
    return lines;
  };

  let y = 0;
  const rectangle = (x: number, y: number, w: number, h: number, color: string) => {
    pdf.setFillColor(color);
    pdf.rect(x, y, w, h, 'F');
  };
  const startPage = (add: boolean) => {
    if (add) pdf.addPage();
    const detail = { size: 10, color: '#FEFAE0' };
    const details = [...metadata, headings.join('   |   ')].flatMap((text) => wrap(text, width - 36, detail));
    const titleStyle = { size: 21, bold: true, color: '#FEFAE0' };
    const titles = wrap(title, width - 36, titleStyle);
    const titleHeight = Math.max(0, titles.length - 1) * 24;
    const headerHeight = 47 + titleHeight + details.length * 13;
    rectangle(margin, margin, width, headerHeight, '#3A422E');
    titles.forEach((line, index) => drawText(line.text, margin + 17, margin + 26 + index * 24, line));
    details.forEach((line, index) => drawText(line.text, margin + 18, margin + 45 + titleHeight + index * 13, line));
    y = margin + headerHeight + 13;
  };

  type Cell = { lines: Line[]; fill: string };
  const cell = (text: string, w: number, fill: string, style: TextStyle = body): Cell =>
    ({ lines: wrap(text, w - 16, style), fill });
  const lineHeight = 12;
  const drawRow = (cells: Cell[], widths: number[], offset: number, count: number) => {
    const height = 12 + Math.max(1, count) * lineHeight;
    let x = margin;
    cells.forEach(({ fill, lines }, index) => {
      rectangle(x, y, widths[index], height, fill);
      pdf.setDrawColor('#B2B39D');
      pdf.setLineWidth(0.55);
      pdf.rect(x, y, widths[index], height);
      lines.slice(offset, offset + count).forEach((line, lineIndex) => drawText(line.text, x + 8, y + 14 + lineIndex * lineHeight, line));
      x += widths[index];
    });
    y += height;
  };

  const drawTable = (titles: string[], widths: number[], data: Cell[][], section?: string) => {
    const head = () => {
      if (section) {
        drawText(section, margin, y + 14, { ...bold, size: 13 });
        y += 23;
      }
      const headers = titles.map((title, index) => cell(title, widths[index], '#CCD5AE', bold));
      drawRow(headers, widths, 0, Math.max(...headers.map((header) => header.lines.length)));
    };
    head();
    for (const row of data) {
      const lines = Math.max(1, ...row.map((entry) => entry.lines.length));
      const rowHeight = 12 + lines * lineHeight;
      if (y + rowHeight > bottom && (rowHeight <= bottom - 186 || bottom - y < 69)) {
        startPage(true);
        head();
      }
      for (let offset = 0; offset < lines;) {
        const capacity = Math.floor((bottom - y - 12) / lineHeight);
        if (capacity < 1) { startPage(true); head(); continue; }
        const count = Math.min(lines - offset, capacity);
        drawRow(row, widths, offset, count);
        offset += count;
      }
    }
  };

  startPage(false);
  if ('rows' in data) {
    const defaults = [1.25, 2.15, 2.1, .95, .85, .8, .7, .75];
    const custom = data.columnWeights;
    const weights = data.columns.map((_, index) => custom?.[index] || (data.columns.length === defaults.length ? defaults[index] : 1));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const widths = weights.map((weight) => width * weight / total);
    drawTable(data.columns, widths, data.rows.map((row, index) => row.map((value, column) =>
      cell(value, widths[column], index % 2 ? '#E9EDC9' : '#FEFAE0', column === 1 ? bold : body))));
  } else {
    const { days, grid, summary, labels } = data;
    const timeWidth = 84;
    const dayWidth = (width - timeWidth) / days.length;
    drawTable(['Time slot', ...days], [timeWidth, ...days.map(() => dayWidth)], grid.map(({ time, cells }) => [
      cell(time, timeWidth, '#FAEDCD', bold),
      ...cells.map((slot) => slot ? {
        fill: slot.fill,
        lines: slot.lines.flatMap(({ value }, index) =>
          value ? wrap(value, dayWidth - 16, index ? body : bold) : []),
      } : cell('', dayWidth, '#FEFAE0')),
    ]));

    for (const section of [labels.summary, labels.breakdown]) {
      const metrics = summary.filter((entry) => entry.section === section);
      if (!metrics.length) continue;
      y += 14;
      if (y + 82 > bottom) startPage(true);
      const widths = [width - 230, 50, 120, 60];
      drawTable([section === labels.summary ? labels.group : 'Activity', 'Slots', 'Allocated time', 'Share'], widths,
        metrics.map(({ label, periods, minutes, share }, index) => {
          const fill = index % 2 ? '#E9EDC9' : '#FEFAE0';
          return [
            cell(label, widths[0], fill, bold),
            cell(String(periods ?? ''), widths[1], fill),
            cell(Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min', widths[2], fill),
            cell(share + '%', widths[3], fill),
          ];
        }), section);
    }
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    drawText('Scheduler.ai', margin, pageHeight - 22, muted);
    setFont(muted);
    pdf.text(page + ' / ' + pages, pageWidth - margin, pageHeight - 22, { align: 'right' });
  }
  pdf.save(filename + '.pdf');
}
