import { maxScheduleRows } from '../../../supabase/functions/_shared/gemini';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, Plus, Trash2 } from 'lucide-react';
import type { ParsedScheduleRow } from '@/types/scheduler';
import { useScheduler } from '@/store/SchedulerContext';
import { useAccount } from '@/store/AccountContext';
import { extractSchedule, ScheduleImportError } from '@/services/geminiSchedule';
import { getGeminiKey } from '@/services/geminiKey';
import { GeminiKeyEditor } from '@/components/settings/GeminiKeyEditor';
import { getDayName, isIsoCalendarDate, toIsoDate } from '@/utils/dateUtils';
import { Button, Input, Modal } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { plainText } from '@/utils/plainText';
import { cn } from '@/utils/cn';

interface PdfImportModalProps {
  open?: boolean;
  onClose?: () => void;
  inline?: boolean;
  onImported?: (summary: { addedDays: number; addedTests: number; skippedDays: number }) => void;
}

export function PdfImportModal({ open = true, onClose, onImported, inline = false }: PdfImportModalProps) {
  const { importScheduleRows, subjectOptions } = useScheduler();
  const account = useAccount();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keyDetails = useRef<HTMLDetailsElement>(null);
  const activeRequest = useRef<AbortController | null>(null);

  const [dragging, setDragging] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const loading = Boolean(loadingMessage);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<'extracted' | 'manual' | null>(null);
  const [rows, setRows] = useState<{ id: string; row: ParsedScheduleRow }[]>([]);

  useEffect(() => () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
  }, []);

  const step = preview ? 'preview' : 'upload';
  const reviewSubjects = [...new Set(rows.map(({ row }) => row.subject).filter(Boolean))];
  const hasInvalidRow = rows.some(({ row }) =>
    !isIsoCalendarDate(row.date) || !plainText(row.subject) || !plainText(row.topic));

  const resetModal = () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setDragging(false);
    setLoadingMessage('');
    setErrorMsg(null);
    setLastFile(null);
    setPreview(null);
    setRows([]);
  };

  const handleClose = () => {
    resetModal();
    onClose?.();
  };

  const handleFile = async (file: File) => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setLastFile(file);
    setLoadingMessage('Sending timetable to Google Gemini…');
    setErrorMsg(null);
    try {
      const extractedRows = await extractSchedule(file, {
        signal: request.signal,
        client: account?.client,
        apiKey: getGeminiKey(account?.session.user.id),
        onProgress: (message) => {
          if (activeRequest.current === request) setLoadingMessage(message);
        },
      });
      if (activeRequest.current !== request) return;
      setRows(extractedRows.map((row) => ({ id: crypto.randomUUID(), row })));
      setPreview('extracted');
    } catch (error) {
      if (activeRequest.current === request) {
        if (error instanceof ScheduleImportError && error.showKeyEditor && keyDetails.current) keyDetails.current.open = true;
        setErrorMsg(error instanceof Error ? error.message : String(error));
      }
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setLoadingMessage('');
      }
    }
  };

  const updateRow = (id: string, patch: Partial<ParsedScheduleRow>) => {
    setRows((previous) => previous.map((entry) =>
      entry.id === id ? { id, row: { ...entry.row, ...patch } } : entry));
  };

  const addEmptyRow = () => {
    const id = crypto.randomUUID();
    const row = { date: toIsoDate(new Date()), subject: subjectOptions[0] ?? '', topic: '', is_test: false };
    setRows((previous) => previous.length < maxScheduleRows ? [...previous, { id, row }] : previous);
  };

  const removeRow = (id: string) => setRows((previous) => previous.filter((entry) => entry.id !== id));

  const handleConfirmImport = () => {
    if (!rows.length || hasInvalidRow) return;
    const summary = importScheduleRows(rows.map(({ row }) => row), preview === 'manual' ? 'manual' : 'pdf');
    onImported?.(summary);
    handleClose();
  };

  const title = preview === 'manual' ? 'Enter timetable rows' : preview ? 'Review & Edit Extracted Schedule' : 'Import your timetable PDF';
  const subtitle = preview === 'manual' ? 'Add the dates, subjects, and topics you want to save.'
    : preview ? `${rows.length} rows from ${lastFile?.name}. Review the fields before saving.`
    : 'Upload your timetable to add study days and tests to your planner.';

  const content = (
    <>
      {step === 'upload' ? (
        <div className="space-y-5">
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
              if (file && !loading) void handleFile(file);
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
                {loading ? loadingMessage : 'Drop your timetable PDF (or screenshot) here, or click to browse'}
              </span>
              <span className="mt-1 block text-xs text-[#6B705C] dark:text-text-secondary">
                Google Gemini reads your original PDF or image.
              </span>
            </button>
          </div>

          {loading && <Button type="button" size="sm" variant="outline" onClick={resetModal}>Cancel import</Button>}

          <details ref={keyDetails} className="space-y-3">
            <summary className="cursor-pointer text-sm font-semibold">Gemini API key</summary>
            <GeminiKeyEditor disabled={loading} />
          </details>

          {errorMsg && (
            <div className="space-y-2">
              <div role="alert" className="flex items-start gap-2 rounded-2xl border border-[#C86D51]/40 bg-[#F8E2DA] px-4 py-3 text-xs text-[#9C4228] dark:text-danger-text dark:bg-danger-bg dark:border-border-subtle">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="min-w-0 whitespace-pre-wrap break-words">{errorMsg}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {lastFile && <Button type="button" size="sm" variant="outline" onClick={() => void handleFile(lastFile)}>Retry file</Button>}
                <Button type="button" size="sm" variant="ghost" onClick={() => { addEmptyRow(); setPreview('manual'); }}>
                  Enter rows manually
                </Button>
              </div>
            </div>
          )}

        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#6B705C] dark:text-text-secondary">
              Rows checked as <strong>Test Day</strong> auto-sync to Test Tracker.
            </span>
            <Button type="button" size="sm" variant="outline" disabled={rows.length >= maxScheduleRows} onClick={addEmptyRow}>
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </Button>
          </div>

          {preview === 'extracted' && !rows.length && <p role="status" className="text-sm text-text-secondary">
            Google Gemini found no schedule rows in this file.
          </p>}
          {hasInvalidRow && <p role="status" className="text-sm text-danger-text">
            Each row needs a valid date, subject, and topic.
          </p>}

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
                {rows.map(({ id, row }) => (
                  <tr key={id} className="hover:bg-[#FEFAE0]/40 dark:hover:bg-bg-elevated">
                    <td className="px-2.5 py-2">
                      <Input
                        type="date"
                        aria-label="Date"
                        value={row.date}
                        onChange={(e) => updateRow(id, { date: e.target.value })}
                        className="py-1.5 px-2 text-xs w-[134px]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <Input
                        value={isIsoCalendarDate(row.date) ? getDayName(row.date) : ''} readOnly aria-label="Weekday"
                        className="py-1.5 px-2 text-xs w-[104px]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <SubjectSelect
                        compact ariaLabel="Subject" extraSubjects={reviewSubjects}
                        value={row.subject}
                        onChange={(subject) => updateRow(id, { subject })}
                        className="min-w-[140px]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <Input
                        value={row.topic} aria-label="Chapter or topic"
                        onChange={(e) => updateRow(id, { topic: e.target.value })}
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
                            updateRow(id, { is_test: e.target.checked })
                          }
                          aria-label="Toggle Test Day"
                          className="size-5 cursor-pointer rounded accent-[#3A422E]"
                        />
                      </label>
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(id)}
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
            <Button type="button" variant="outline" onClick={resetModal}>
              Back to Upload
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {!inline && <Button type="button" variant="ghost" onClick={handleClose}>
                Cancel
              </Button>}
              <Button type="button" disabled={rows.length === 0 || hasInvalidRow} onClick={handleConfirmImport}>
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
