const storageKey = (userId?: string) => `scheduler_gemini_key_v1:${userId ?? 'local'}`;

export function getGeminiKey(userId?: string) {
  try { return localStorage.getItem(storageKey(userId)) ?? ''; }
  catch { return ''; }
}

export function saveGeminiKey(value: string, userId?: string) {
  if (value.trim()) localStorage.setItem(storageKey(userId), value.trim());
  else localStorage.removeItem(storageKey(userId));
}
