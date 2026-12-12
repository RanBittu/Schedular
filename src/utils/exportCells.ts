import { plainText } from './plainText';

export const csvFormulaPattern = /^(?:[\s\uFEFF]*[=+\-@＝＋－＠]|[\s\uFEFF]*[\t\r\n])/u;

export function spreadsheetText(value: string) {
  const text = plainText(value);
  return csvFormulaPattern.test(value) || csvFormulaPattern.test(text) ? "'" + text : text;
}
