import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeCategoryName } from '@/services/subjectCategories';
import { cleanChapterLine, newChapter } from '@/services/syllabus';

const models = ['gemini-3.5-flash-lite', 'gemini-3.6-flash'];
const media: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

export async function extractRevisionSyllabus(client: SupabaseClient, file: File, signal: AbortSignal) {
  const mime = media[file.name.split('.').pop()?.toLowerCase() ?? ''];
  if (!mime || (file.type && file.type !== 'application/octet-stream' && file.type !== mime)) {
    throw new Error('Choose a PDF, PNG, JPEG, or WebP file.');
  }
  if (!file.size || file.size > 20 * 1024 * 1024) throw new Error('Choose a nonempty file up to 20 MB.');

  for (const model of models) {
    const { data, error } = await client.functions.invoke('schedule-ai?purpose=syllabus', {
      body: file, headers: { 'Content-Type': mime, 'x-scheduler-gemini-model': model }, signal,
    });
    if (signal.aborted) throw new Error('Extraction cancelled.');
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const response = error.context as Response;
        const message = await response.json().catch(() => null);
        if ([500, 502, 503, 504].includes(response.status) && !message?.code && model !== models[models.length - 1]) continue;
        throw new Error(response.status === 404 ? 'Gemini syllabus import is unavailable in this workspace.'
          : typeof message?.error === 'string' ? message.error : 'Gemini could not read this file.');
      }
      throw new Error('Gemini syllabus import could not connect. Try again when online.');
    }
    const candidate = data?.candidates?.[0];
    const output = candidate?.content?.parts?.find((part: { text?: string; thought?: boolean }) => !part.thought && part.text)?.text;
    if (typeof output !== 'string' || candidate?.finishReason === 'MAX_TOKENS') break;
    const parsed = JSON.parse(output) as { chapters?: unknown };
    if (!Array.isArray(parsed.chapters)) break;

    const value = (raw: unknown) => typeof raw === 'string' ? cleanChapterLine(raw) : '';
    const chapters = parsed.chapters.slice(0, 1000).flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return [];
      const subject = normalizeCategoryName(value(entry.subject));
      const title = value(entry.title);
      if (!subject || !title) return [];
      return [newChapter(subject, {
        title, number: value(entry.number), section: value(entry.section) || undefined,
        topics: Array.isArray(entry.topics) ? entry.topics.slice(0, 100).map(value).filter(Boolean) : [],
      })];
    });
    if (chapters.length) return chapters;
    break;
  }
  throw new Error('No complete syllabus could be extracted. Try a shorter document or paste the outline.');
}
