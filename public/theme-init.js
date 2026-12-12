try {
  const saved = localStorage.getItem('scheduler_theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = saved === 'dark' || (saved !== 'light' && prefersDark) ? 'dark' : 'light';
} catch {
  // Keep the default theme when browser storage is unavailable.
}
