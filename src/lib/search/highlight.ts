/**
 * Splits a game name into plain and matched parts for the autocomplete (step 13: bold the typed text). Matching
 * ignores case and accents, and each word of the query is found on its own ("zelda oca" marks both words).
 */

export interface Part {
  text: string;
  match: boolean;
}

/** Lowercased, accent-free text with, for each of its characters, the index of the original character. */
function fold(text: string): { folded: string; origin: number[] } {
  let folded = "";
  const origin: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const base = text[i].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    for (const ch of base) {
      folded += ch;
      origin.push(i);
    }
  }
  return { folded, origin };
}

export function highlightParts(name: string, query: string): Part[] {
  const words = fold(query).folded.split(/\s+/).filter((w) => w.length > 0);
  if (!words.length) return [{ text: name, match: false }];
  const { folded, origin } = fold(name);
  const marked = new Array<boolean>(name.length).fill(false);
  for (const word of words) {
    let from = 0;
    for (let at = folded.indexOf(word, from); at !== -1; at = folded.indexOf(word, from)) {
      for (let k = at; k < at + word.length; k++) marked[origin[k]] = true;
      from = at + word.length;
    }
  }
  const parts: Part[] = [];
  for (let i = 0; i < name.length; i++) {
    const last = parts.at(-1);
    if (last && last.match === marked[i]) last.text += name[i];
    else parts.push({ text: name[i], match: marked[i] });
  }
  return parts;
}
