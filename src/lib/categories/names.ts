import type { Locale } from "@/lib/site";

/**
 * Category names are built from typed phrase parts, per language (D11), so "JRPGs released on the Sega
 * Saturn" and "RPG japoneses lanzados en Sega Saturn" come from the same two facet values.
 *
 * A name has one **head** (the noun: "games", "shooters", "JRPGs"; "juegos" by default), any number of
 * **modifiers** (tight to the noun: English puts them before it, "Co-op shooters"; Spanish after it,
 * "Shooters cooperativos") and **qualifiers** (after the noun in both: "released on the Nintendo 64").
 *
 * Spanish parts agree with the head's gender: `{o}` becomes "o" or "a" ("lanzad{o}s" → "lanzadas" after
 * "Novelas visuales"). Every head is plural.
 */
export type Gender = "m" | "f";

export interface Head {
  /** Lower-case unless it's a proper noun or acronym ("shooters", "JRPGs"); capitalised when it starts the name. */
  en: string;
  es: string;
  esGender: Gender;
}

export interface Part {
  en: string;
  /** May contain `{o}` for gender agreement. */
  es: string;
  /** English modifiers go before the head; set false for one that reads after it. */
  enBefore?: boolean;
}

export interface Qualifier extends Part {
  /**
   * Shorter form used right after a qualifier that has `takesShortTime` ("developed by Konami in the 1990s"
   * instead of "developed by Konami released in the 1990s"). Only time qualifiers have one.
   */
  short?: { en: string; es: string };
  /** Whether a following time qualifier may use its short form (participles: developed, published, made). */
  takesShortTime?: boolean;
}

export interface Phrases {
  head?: Head;
  modifier?: Part;
  qualifier?: Qualifier;
  /** The whole name when the value is a category on its own ("Nintendo 64 games"); composed otherwise. */
  alone?: { en: string; es: string };
  /** The form used when a template doesn't ask for one; otherwise head, then modifier, then qualifier. */
  prefer?: Form;
}

export type Form = "head" | "modifier" | "qualifier";

export interface NamePart {
  phrases: Phrases;
  /** Which form this part takes; falls back to the value's first available form (head, modifier, qualifier). */
  form?: Form;
}

export type CategoryNames = Record<Locale, string>;

export const GAMES_HEAD: Head = { en: "games", es: "juegos", esGender: "m" };

/** The form a part takes in a combined name. */
export function formOf(part: NamePart): Form {
  const { phrases, form } = part;
  if (form && phrases[form]) return form;
  if (phrases.prefer && phrases[phrases.prefer]) return phrases.prefer;
  if (phrases.head) return "head";
  if (phrases.modifier) return "modifier";
  if (phrases.qualifier) return "qualifier";
  throw new Error("A facet value has no phrase forms");
}

/** Capitalises the first letter, except in words like "iOS" or "eShop" whose case is part of the name. */
export function capitalize(text: string): string {
  if (/^[a-z]+[A-Z]/.test(text)) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Replaces Spanish `{o}` markers with the head's gender ending. */
export const agree = (text: string, gender: Gender) => text.replaceAll("{o}", gender === "m" ? "o" : "a");

/**
 * The name of a category made of `parts`, in both languages. One part with an `alone` form uses it; a name
 * with two heads is an error (templates never combine two).
 */
export function composeName(parts: readonly NamePart[]): CategoryNames {
  if (parts.length === 1 && parts[0].phrases.alone) {
    const { en, es } = parts[0].phrases.alone;
    return { en: capitalize(en), "es-CL": capitalize(es) };
  }
  const heads = parts.filter((p) => formOf(p) === "head");
  if (heads.length > 1) throw new Error("A category name can't have two heads");
  const head = heads[0]?.phrases.head ?? GAMES_HEAD;
  const modifiers = parts.filter((p) => formOf(p) === "modifier").map((p) => p.phrases.modifier!);
  const qualifiers = parts.filter((p) => formOf(p) === "qualifier").map((p) => p.phrases.qualifier!);

  const qualifierTexts = (lang: "en" | "es") =>
    qualifiers.map((q, i) => {
      const previous = qualifiers[i - 1];
      return previous?.takesShortTime && q.short ? q.short[lang] : q[lang];
    });

  const en = [
    ...modifiers.filter((m) => m.enBefore !== false).map((m) => m.en),
    head.en,
    ...modifiers.filter((m) => m.enBefore === false).map((m) => m.en),
    ...qualifierTexts("en"),
  ].join(" ");
  const es = [head.es, ...modifiers.map((m) => m.es), ...qualifierTexts("es")]
    .map((text) => agree(text, head.esGender))
    .join(" ");
  return { en: capitalize(en), "es-CL": capitalize(es) };
}

// ── Phrase builders shared by the facet kinds ──────────────────────────────────────────────────────────

/** "the Nintendo 64" for consoles and handhelds, "PC" for the rest. */
export const withArticle = (name: string, article: boolean) => (article ? `the ${name}` : name);

/** A platform (or a merged pair such as NES and Famicom). */
export function platformPhrases(name: { en: string; es: string; article: boolean }): Phrases {
  return {
    modifier: { en: name.en, es: `de ${name.es}` },
    qualifier: { en: `released on ${withArticle(name.en, name.article)}`, es: `lanzad{o}s en ${name.es}` },
    alone: { en: `${name.en} games`, es: `juegos de ${name.es}` },
    prefer: "qualifier",
  };
}

/** A group of platforms, named in the plural ("handhelds" / "consolas portátiles"). */
export function platformGroupPhrases(name: { en: string; es: string; enAlone?: string; esAlone?: string }): Phrases {
  return {
    qualifier: { en: `released on ${name.en}`, es: `lanzad{o}s en ${name.es}` },
    alone: { en: name.enAlone ?? `games released on ${name.en}`, es: name.esAlone ?? `juegos lanzados en ${name.es}` },
  };
}

export function developerPhrases(name: string): Phrases {
  return { qualifier: { en: `developed by ${name}`, es: `desarrollad{o}s por ${name}`, takesShortTime: true } };
}

export function publisherPhrases(name: string): Phrases {
  return { qualifier: { en: `published by ${name}`, es: `publicad{o}s por ${name}`, takesShortTime: true } };
}

export function enginePhrases(name: string): Phrases {
  return { qualifier: { en: `made with ${name}`, es: `hech{o}s con ${name}`, takesShortTime: true } };
}

/** A franchise or a collection (series): "Castlevania games" / "Juegos de Castlevania". */
export function seriesPhrases(name: string): Phrases {
  return { modifier: { en: name, es: `de ${name}` }, alone: { en: `${name} games`, es: `juegos de ${name}` } };
}

export function yearPhrases(year: number): Phrases {
  return {
    qualifier: {
      en: `released in ${year}`,
      es: `lanzad{o}s en ${year}`,
      short: { en: `in ${year}`, es: `en ${year}` },
    },
  };
}

/** "the 1990s" / "los 90"; Spanish says "los 2000" and "los 2010" for the later decades. */
export function decadeLabel(decade: number): { en: string; es: string } {
  const es = decade < 2000 ? String(decade % 100).padStart(2, "0") : String(decade);
  return { en: `the ${decade}s`, es: `los ${es}` };
}

export function decadePhrases(decade: number): Phrases {
  const label = decadeLabel(decade);
  return {
    qualifier: {
      en: `released in ${label.en}`,
      es: `lanzad{o}s en ${label.es}`,
      short: { en: `in ${label.en}`, es: `en ${label.es}` },
    },
  };
}

/** "Games with “Dark” in the title" / "Juegos con “Dark” en el título" (D40). */
export function titleWordPhrases(word: string): Phrases {
  return { qualifier: { en: `with “${word}” in the title`, es: `con “${word}” en el título` } };
}

/** The current, unfinished span of years: "released in 2025 or later" / "lanzados desde 2025" (D39). */
export function openRangePhrases(from: number): Phrases {
  return {
    qualifier: {
      en: `released in ${from} or later`,
      es: `lanzad{o}s desde ${from}`,
      short: { en: `in ${from} or later`, es: `desde ${from}` },
    },
  };
}

export function rangePhrases(from: number, to: number): Phrases {
  return {
    qualifier: {
      en: `released ${from}–${to}`,
      es: `lanzad{o}s entre ${from} y ${to}`,
      short: { en: `in ${from}–${to}`, es: `entre ${from} y ${to}` },
    },
  };
}
