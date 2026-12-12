// Store text without invisible control characters. React escapes it when rendering.
export function stripTextControls(value: string): string {
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '');
}

export function plainText(value: string): string {
  return stripTextControls(value).trim();
}
