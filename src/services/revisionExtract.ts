import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeCategoryName } from '@/services/subjectCategories';
import { cleanChapterLine, newChapter } from '@/services/syllabus';
import { schedulerAi } from './schedulerAi';

export async function extractRevisionSyllabus(client: SupabaseClient | undefined, file: File, signal: AbortSignal) {
  const { chapters } = await schedulerAi(client, 'syllabus', file, signal);
  if (!chapters.length) throw new Error('No syllabus found. Try a clearer file or paste the outline.');
  return chapters.map(entry => newChapter(normalizeCategoryName(cleanChapterLine(entry.subject)), {
    title: cleanChapterLine(entry.title), number: cleanChapterLine(entry.number),
    section: cleanChapterLine(entry.section) || undefined, topics: entry.topics.map(cleanChapterLine).filter(Boolean),
  }));
}
