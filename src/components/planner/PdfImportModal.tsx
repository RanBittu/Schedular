import { GeminiKeyEditor } from '@/components/settings/GeminiKeyEditor';
import { useGeminiKey } from '@/store/GeminiKeyContext';
import { useAccount } from '@/store/AccountContext';
import { getScheduleAi, defaultPreference } from '@/services/ai';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ParsedScheduleRow } from '@/types/scheduler';
import { useScheduler } from '@/store/SchedulerContext';
import {
  extractScheduleFromFile,
  extractScheduleWithAi,
  getSampleScheduleText,
  MAX_AI_FILE_BYTES,
  parseScheduleText,
  PdfExtractionResult,
} from '@/services/pdfExtractor';
import { getDayName, isIsoCalendarDate, toIsoDate } from '@/utils/dateUtils';
import { Badge, Button, Input, Modal } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { plainText } from '@/utils/plainText';
import { cn } from '@/utils/cn';

interface PdfImportModalProps {
  open?: boolean;
  onClose?: () => void;
  inline?: boolean;
  onImported?: (summary: { addedDays: number; addedTests: number; skippedDays: number }) => void;
}

const METHOD_LABELS: Record<PdfExtractionResult['method'], string> = {
  ai: 'AI extraction',
  'ai-vision': 'AI document extraction',
  'ocr-ai': 'Browser OCR + AI',
  'ocr-heuristic': 'Browser OCR',
  heuristic: 'Smart Local Parser',
};

function scheduleRowKey(row: ParsedScheduleRow): string {
  const normalize = (value: string) => plainText(value).replace(/\s+/g, ' ').toLowerCase();
  return JSON.stringify([row.date, normalize(row.subject), normalize(row.topic)]);
}

export function PdfImportModal({ open = true, onClose, onImported, inline = false }: PdfImportModalProps) {
  const { db, importScheduleRows } = useScheduler();
  const account = useAccount();
  const gemini = useGeminiKey();
  const ai = getScheduleAi(db.settings, account && { client: account.client, geminiKey: gemini.key });
  const provider = (db.settings.ai ?? defaultPreference).provider;
  const canReadOriginal = (file: File) => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImage = /^(image\/(png|jpeg|webp))$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
    return Boolean(ai) && file.size <= MAX_AI_FILE_BYTES && (isPdf ? provider !== 'custom' : isImage);
  };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aiRequest = useRef<AbortController | null>(null);
  const fileRead = useRef(0);

  const [step, setStep] = useState<'upload' | 'preview'>('upload');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Extracting schedule...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [method, setMethod] = useState<PdfExtractionResult['method']>('heuristic');
  const [fileName, setFileName] = useState<string>('');
  const [rows, setRows] = useState<ParsedScheduleRow[]>([]);
  const [removedDuplicates, setRemovedDuplicates] = useState(0);
  const [pastedText, setPastedText] = useState('');
  const [rawExtractedText, setRawExtractedText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [aiPending, setAiPending] = useState(false);

  useEffect(() => () => {
    aiRequest.current?.abort();
    aiRequest.current = null;
    fileRead.current++;
  }, []);

  const reviewSubjects = useMemo(() => [...new Set(rows.map(({ subject }) => subject).filter(Boolean))], [rows]);
  const reviewIssues = useMemo(() => {
    const firstByKey = new Map<string, string>();
    const duplicateIds = new Set<string>();
    let invalid = 0;
    let duplicates = 0;
    rows.forEach((row) => {
      const validDate = isIsoCalendarDate(row.date);
      if (!validDate || !plainText(row.subject) || !plainText(row.topic)) invalid += 1;
      const key = scheduleRowKey(row);
      const first = firstByKey.get(key);
      if (first === undefined) {
        firstByKey.set(key, row.tempId);
      } else {
        duplicates += 1;
        duplicateIds.add(first);
        duplicateIds.add(row.tempId);
      }
    });
    return { invalid, duplicates, duplicateIds };
  }, [rows]);

  const cancelAi = () => {
    aiRequest.current?.abort();
    aiRequest.current = null;
    setAiPending(false);
  };

  const resetModal = () => {
    cancelAi();
    fileRead.current++;
    setStep('upload');
    setDragging(false);
    setLoading(false);
    setStatusMessage('Extracting schedule...');
    setErrorMsg(null);
    setWarningMsg(null);
    setFileName('');
    setRows([]);
    setRemovedDuplicates(0);
    setPastedText('');
    setRawExtractedText('');
    setShowRawText(false);
    setSourceFile(null);
  };

  const handleClose = () => {
    resetModal();
    onClose?.();
  };

  const applyExtractionResult = (result: PdfExtractionResult, label: string) => {
    const uniqueRows = new Map<string, ParsedScheduleRow>();
    for (const row of result.rows) {
      // Keep conflicting Test Day selections visible for review.
      const key = JSON.stringify([scheduleRowKey(row), row.is_test]);
      if (!uniqueRows.has(key)) uniqueRows.set(key, row);
    }
    setRemovedDuplicates(result.rows.length - uniqueRows.size);
    setRawExtractedText(result.rawText);
    setMethod(result.method);
    setFileName(label);

    if (result.rows.length === 0) {
      setWarningMsg(
        result.warning ||
          'Text was extracted, but no structured date/subject rows matched automatically. Check the raw text below or add rows manually.'
      );
      setShowRawText(Boolean(result.rawText.trim()));
      setRows([
        {
          tempId: `manual-${Date.now()}`,
          date: toIsoDate(new Date()),
          day: getDayName(toIsoDate(new Date())),
          subject: 'Maths',
          topic: '',
          is_test: false,
        },
      ]);
    } else {
      setWarningMsg(result.warning ?? null);
      setRows([...uniqueRows.values()]);
    }
    setStep('preview');
  };

  const processExtractedText = (rawText: string, label: string) => {
    cancelAi();
    if (step === 'upload') setSourceFile(null);
    setErrorMsg(null);
    try {
      applyExtractionResult(parseScheduleText(rawText), label);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse schedule.');
    }
  };

  const handleFile = async (file: File) => {
    const read = ++fileRead.current;
    setSourceFile(null);
    setLoading(true);
    setStatusMessage('Reading file...');
    setErrorMsg(null);
    setWarningMsg(null);
    try {
      const result = await extractScheduleFromFile(
        file,
        (progressMsg) => { if (read === fileRead.current) setStatusMessage(progressMsg); }
      );
      if (read !== fileRead.current) return;
      setSourceFile(file);
      applyExtractionResult(result, file.name);
    } catch (err) {
      if (read !== fileRead.current) return;
      const message = err instanceof Error ? err.message : 'Failed to read PDF or image file.';
      if (canReadOriginal(file)) {
        setSourceFile(file);
        applyExtractionResult({ rows: [], rawText: '', method: 'heuristic', warning: message }, file.name);
      } else setErrorMsg(message);
    } finally {
      if (read === fileRead.current) setLoading(false);
    }
  };

  const refineWithAi = async (file?: File) => {
    if (!ai || aiRequest.current) return;
    const request = new AbortController();
    aiRequest.current = request;
    setAiPending(true);
    setErrorMsg(null);
    try {
      const result = await extractScheduleWithAi(ai, rawExtractedText, method, request.signal, file);
      if (aiRequest.current === request) applyExtractionResult(result, fileName);
    } catch (err) {
      if (aiRequest.current === request) {
        setErrorMsg(err instanceof Error ? err.message : 'AI extraction failed.');
      }
    } finally {
      if (aiRequest.current === request) {
        aiRequest.current = null;
        setAiPending(false);
      }
    }
  };

  const updateRow = (tempId: string, patch: Partial<ParsedScheduleRow>) => {
    if (aiRequest.current) cancelAi();
    setRows((prev) =>
      prev.map((row) => {
        if (row.tempId !== tempId) return row;
        const updated = { ...row, ...patch };
        if (patch.date !== undefined) {
          updated.day = isIsoCalendarDate(patch.date) ? getDayName(patch.date) : '';
        }
        return updated;
      })
    );
  };

  const addEmptyRow = () => {
    if (aiRequest.current) cancelAi();
    const today = toIsoDate(new Date());
    setRows((prev) => [
      ...prev,
      {
        tempId: `row-${Date.now()}`,
        date: today,
        day: getDayName(today),
        subject: 'Maths',
        topic: '',
        is_test: false,
      },
    ]);
  };

  const removeRow = (tempId: string) => {
    if (aiRequest.current) cancelAi();
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleConfirmImport = () => {
    if (reviewIssues.invalid > 0 || reviewIssues.duplicates > 0) {
      setErrorMsg('Resolve the incomplete, invalid, or duplicate rows before importing.');
      return;
    }
    const valid = rows.map((row) => ({ ...row, subject: plainText(row.subject), topic: plainText(row.topic) }));
    if (valid.length === 0) {
      setErrorMsg('Please ensure at least one row has a valid date and topic.');
      return;
    }
    const summary = importScheduleRows(valid);
    onImported?.(summary);
    handleClose();
  };

  const title = step === 'upload' ? 'Import your timetable PDF' : 'Review & Edit Extracted Schedule';
  const subtitle = step === 'upload'
    ? 'Upload your timetable to add study days and tests to your planner.'
    : `${rows.length} rows ready from ${fileName}. Fix any fields before saving.`;

  const content = (
    <>
      {step === 'upload' ? (
        <div className="space-y-5">
          {(provider === 'gemini' || gemini.key) && <GeminiKeyEditor disabled={loading} />}
          {/* Drag and Drop Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={cn(
              'rounded-[20px] border-2 border-dashed text-center transition-all',
              dragging
                ? 'border-[#3A422E] bg-[#E9EDC9]/60 dark:bg-success-bg dark:border-border-subtle'
                : 'border-[#D4A373]/60 bg-white hover:bg-[#FAEDCD]/35 dark:bg-bg-elevated dark:hover:bg-bg-card dark:border-border-subtle',
              loading && 'pointer-events-none opacity-85'
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />
            <button type="button" disabled={loading} onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-[18px] p-8 focus-visible:outline focus-visible:outline-accent-primary">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E9EDC9] text-[#3A422E] dark:text-accent-secondary dark:bg-success-bg">
                {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <FileUp className="h-6 w-6" />}
              </span>
              <span className="block text-sm font-bold text-[#2B2D26] dark:text-text-primary" aria-live="polite">
                {loading ? statusMessage : 'Drop your timetable PDF (or screenshot) here, or click to browse'}
              </span>
              <span className="mt-1 block text-xs text-[#6B705C] dark:text-text-secondary">
                Supports text PDFs, scanned PDFs, and images.
              </span>
            </button>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-[#C86D51]/40 bg-[#F8E2DA] px-4 py-3 text-xs text-[#9C4228] dark:text-danger-text dark:bg-danger-bg dark:border-border-subtle">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Optional Paste Raw Schedule Text or Load Demo */}
          {!inline && <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 space-y-3 dark:bg-bg-elevated dark:border-border-subtle">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                Or paste raw schedule text directly
              </p>
              <button
                type="button"
                onClick={() => setPastedText(getSampleScheduleText())}
                className="inline-flex items-center gap-1 rounded-full bg-[#FAEDCD] px-2.5 py-1 text-[11px] font-bold text-[#7D552D] hover:bg-[#F3DFB2] dark:text-holiday-text dark:bg-holiday-bg dark:hover:bg-bg-elevated"
              >
                <Sparkles className="h-3 w-3" />
                Load Sample Schedule
              </button>
            </div>
            <textarea
              rows={4}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="2026-11-28 | Saturday | Science | Acids, Bases & Salts Quiz | Test"
              className="w-full rounded-xl border border-[#E5DEC9] bg-[#FEFAE0]/45 p-3 text-xs text-[#2B2D26] placeholder:text-[#6B705C]/70 focus:border-[#D4A373] focus:outline-none dark:text-text-primary dark:bg-bg-elevated dark:border-border-subtle"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                {ai
                  ? 'AI cleanup is available after preview.'
                  : 'Local parser and browser OCR are available without an API key.'}
              </span>
              <Button
                type="button"
                size="sm"
                disabled={!pastedText.trim() || loading}
                onClick={() => void processExtractedText(pastedText, 'Pasted Text')}
              >
                Parse Text
              </Button>
            </div>
          </div>}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={
                  method === 'ai' || method === 'ai-vision' || method === 'ocr-ai'
                    ? 'sage'
                    : 'olive'
                }
              >
                {METHOD_LABELS[method]}
              </Badge>
              <span className="text-xs text-[#6B705C] dark:text-text-secondary">
                Rows checked as <strong>Test Day</strong> auto-sync to Test Tracker.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {rawExtractedText && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowRawText((v) => !v)}
                >
                  {showRawText ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  Extracted Text
                </Button>
              )}
              <Button type="button" size="sm" variant="outline" onClick={addEmptyRow}>
                <Plus className="h-3.5 w-3.5" />
                Add Row
              </Button>
            </div>
          </div>

          {ai && (
            <div className="flex flex-wrap items-center gap-2">
              {aiPending ? (
                <>
                  <span role="status" className="text-xs text-text-secondary">AI is reading the timetable. You can edit or save the current rows.</span>
                  <Button type="button" size="sm" variant="ghost" onClick={cancelAi}>Stop Waiting</Button>
                </>
              ) : (
                <>
                  {rawExtractedText.trim() && (
                    <Button type="button" size="sm" variant="outline" onClick={() => void refineWithAi()}>
                      <Sparkles className="h-3.5 w-3.5" />
                      Improve Text with AI
                    </Button>
                  )}
                  {sourceFile && canReadOriginal(sourceFile) && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => void refineWithAi(sourceFile)}>
                      Read Original with AI
                    </Button>
                  )}
                </>
              )}
            </div>
          )}

          {(reviewIssues.invalid > 0 || reviewIssues.duplicates > 0) && (
            <div className="rounded-2xl border border-[#D4A373]/50 bg-[#FAEDCD]/60 px-3.5 py-2.5 text-xs text-[#7D552D] dark:border-holiday-text/35 dark:bg-holiday-bg dark:text-holiday-text">
              {reviewIssues.invalid > 0 && `${reviewIssues.invalid} row${reviewIssues.invalid === 1 ? '' : 's'} need a valid date, subject, and topic. `}
              {reviewIssues.duplicates > 0 && 'Review the highlighted rows that share a date, subject, and topic. Edit the entries or remove the extra rows.'}
            </div>
          )}

          {removedDuplicates > 0 && (
            <p role="status" className="text-xs text-[#6B705C] dark:text-text-secondary">
              Removed {removedDuplicates} identical {removedDuplicates === 1 ? 'row' : 'rows'} from the extraction.
            </p>
          )}

          {showRawText && (
            <div className="rounded-2xl border border-[#E5DEC9] bg-white p-3 space-y-2 dark:bg-bg-elevated dark:border-border-subtle">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                  Raw Extracted / OCR Text (editable — click Re-parse if you clean lines)
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void processExtractedText(rawExtractedText, fileName)}
                >
                  <RefreshCw className="h-3 w-3" />
                  Re-parse Text
                </Button>
              </div>
              <textarea
                rows={4}
                value={rawExtractedText}
                onChange={(e) => {
                  if (aiRequest.current) cancelAi();
                  setRawExtractedText(e.target.value);
                }}
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FEFAE0]/45 p-2.5 text-xs font-mono text-[#2B2D26] focus:border-[#D4A373] focus:outline-none dark:text-text-primary dark:bg-bg-elevated dark:border-border-subtle"
              />
            </div>
          )}

          {warningMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-[#FAEDCD]/80 px-3.5 py-2 text-xs text-[#7D552D] dark:text-holiday-text dark:bg-holiday-bg">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{warningMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-[#F8E2DA] px-3.5 py-2 text-xs text-[#9C4228] dark:text-danger-text dark:bg-danger-bg">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Editable Preview Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E5DEC9] bg-white dark:bg-bg-elevated dark:border-border-subtle">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAEDCD]/70 text-[#2B2D26] font-bold border-b border-[#E5DEC9] dark:text-text-primary dark:bg-holiday-bg dark:border-border-subtle">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Day</th>
                  <th className="px-3 py-2.5">Subject</th>
                  <th className="px-3 py-2.5 min-w-[210px]">Chapter / Topic</th>
                  <th className="px-3 py-2.5 text-center">Test Day</th>
                  <th className="px-3 py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE6D0] dark:divide-border-subtle">
                {rows.map((row) => (
                  <tr key={row.tempId} className={reviewIssues.duplicateIds.has(row.tempId)
                    ? 'bg-[#FAEDCD] dark:bg-holiday-bg'
                    : 'hover:bg-[#FEFAE0]/40 dark:hover:bg-bg-elevated'}>
                    <td className="px-2.5 py-2">
                      <Input
                        type="date"
                        aria-label="Date"
                        value={row.date}
                        onChange={(e) => updateRow(row.tempId, { date: e.target.value })}
                        className="py-1.5 px-2 text-xs w-[134px]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <Input
                        value={row.day} readOnly aria-label="Weekday"
                        className="py-1.5 px-2 text-xs w-[104px]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <SubjectSelect
                        compact ariaLabel="Subject" extraSubjects={reviewSubjects}
                        value={row.subject}
                        onChange={(subject) => updateRow(row.tempId, { subject })}
                        className="min-w-[140px]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <Input
                        value={row.topic} aria-label="Chapter or topic"
                        onChange={(e) => updateRow(row.tempId, { topic: e.target.value })}
                        placeholder="Enter chapter or topic..."
                        className="py-1.5 px-2 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <label className="inline-grid size-11 cursor-pointer place-items-center">
                        <input
                          type="checkbox"
                          checked={row.is_test}
                          onChange={(e) =>
                            updateRow(row.tempId, { is_test: e.target.checked })
                          }
                          aria-label="Toggle Test Day"
                          className="size-5 cursor-pointer rounded accent-[#3A422E]"
                        />
                      </label>
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(row.tempId)}
                        className="inline-grid size-11 place-items-center rounded-lg text-[#9C4228] hover:bg-[#F8E2DA] dark:text-danger-text dark:hover:bg-bg-elevated"
                        aria-label="Delete row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => { cancelAi(); setStep('upload'); }}>
              Back to Upload
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {!inline && <Button type="button" variant="ghost" onClick={handleClose}>
                Cancel
              </Button>}
              <Button type="button" disabled={rows.length === 0 || reviewIssues.invalid > 0 || reviewIssues.duplicates > 0} onClick={handleConfirmImport}>
                <CheckCircle2 className="h-4 w-4" />
                Save {rows.length} Days to Planner
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (inline) return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="text-sm text-text-secondary">{subtitle}</p>
      </div>
      {content}
    </section>
  );

  return (
    <Modal open={open} onClose={handleClose} title={title} subtitle={subtitle}
      maxWidthClass={step === 'preview' ? 'max-w-4xl' : 'max-w-xl'}>
      {content}
    </Modal>
  );
}
