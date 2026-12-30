const retiredCredentialKeys = ['scheduler_gemini_key_v1', 'scheduler_custom_ai_key_v1'];
const accountKeys = ['scheduler-focus-v1', 'scheduler_pending_v1', 'scheduler_workspace_cache_v1', 'scheduler_local_import_v1'];

function matchesCacheKey(key: string, prefix: string) {
  return key === prefix || key.startsWith(prefix + ':');
}

function clearMatchingCache(shouldRemove: (key: string) => boolean) {
  for (const storage of ['localStorage', 'sessionStorage'] as const) {
    try {
      const cache = window[storage];
      for (const key of Object.keys(cache)) {
        if (shouldRemove(key)) cache.removeItem(key);
      }
    } catch { /* Storage may be unavailable. */ }
  }
}

export function clearRetiredCredentials() {
  clearMatchingCache((key) => retiredCredentialKeys.some((prefix) => matchesCacheKey(key, prefix)));
}

export function clearAccountCache(userId: string | undefined, authKey?: string) {
  clearMatchingCache((key) => {
    const belongsToAccount = accountKeys.some((prefix) => matchesCacheKey(key, userId ? prefix + ':' + userId : prefix));
    const authCache = authKey && ['', '-user', '-code-verifier'].some((suffix) => key === authKey + suffix);
    return belongsToAccount || Boolean(authCache);
  });
}
