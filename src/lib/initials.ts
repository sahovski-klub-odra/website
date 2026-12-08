/**
 * Initials for avatars: first letter of the first and last name, uppercase.
 * Croatian digraphs Lj, Nj and Dž are one letter of the alphabet, so they are kept whole:
 * "Mario Ljubičić" → "MLJ", "Njegoslav Džaja" → "NJDŽ".
 */
const DIGRAPH = /^(lj|nj|dž)/i;

export function letterOf(word: string): string {
  const w = word.normalize('NFC');
  const m = w.match(DIGRAPH);
  return (m ? m[1] : w.charAt(0)).toUpperCase();
}

export function initials(name: string): string {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  const first = letterOf(parts[0]);
  return parts.length > 1 ? first + letterOf(parts[parts.length - 1]) : first;
}
