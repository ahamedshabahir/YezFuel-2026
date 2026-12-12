/** Sentence case for visible headings; preserve punctuation and spacing. */
export function sentenceCase(text: string): string {
  return text.toLowerCase().replace(/\p{L}/u, letter => letter.toUpperCase());
}
