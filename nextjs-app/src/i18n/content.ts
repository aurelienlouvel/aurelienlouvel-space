import "server-only";
import fr from "./content.fr.json";
import { DEFAULT_LOCALE, type Locale } from "./locale";

/**
 * Traduction du contenu Sanity, écrit en anglais. Chaque dictionnaire associe un
 * texte anglais, tel qu'il est dans Sanity, à sa traduction. Un texte absent du
 * dictionnaire (nouveau, ou modifié depuis) s'affiche en anglais.
 *
 * Un paragraphe de Portable Text est une seule entrée. Ses passages mis en forme
 * (gras, liens…) sont entourés de balises numérotées par leur rang dans le bloc :
 * « Have a peek at <1>applyspace.app</1>. » Un objet au fil du texte (une pile
 * d'outils) est une balise vide : « I build it with <1/>. »
 */
const DICTIONARIES: Partial<Record<Locale, Record<string, string>>> = { fr };

/** Champs qui ne sont pas du texte à lire : identifiants, liens, réglages, noms de personnes. */
const SKIPPED_KEYS = new Set([
  "_id",
  "_key",
  "_type",
  "slug",
  "icon",
  "color",
  "url",
  "platform",
  "side",
  "variant",
  "provider",
  "embedProvider",
  "mediaType",
  "style",
  "listItem",
  "marks",
  "markDefs",
  "organisation",
  "person",
  "author",
]);

type Span = { _type: string; _key?: string; text?: string; marks?: string[] };
type TextBlock = { _type: "block"; _key?: string; children: Span[] };

function isTextBlock(value: object): value is TextBlock {
  return (
    (value as TextBlock)._type === "block" &&
    Array.isArray((value as TextBlock).children)
  );
}

function blockSource(block: TextBlock): string {
  return block.children
    .map((span, i) =>
      span._type !== "span" ? `<${i}/>` : span.marks?.length ? `<${i}>${span.text ?? ""}</${i}>` : (span.text ?? ""),
    )
    .join("");
}

function translateBlock(block: TextBlock, dictionary: Record<string, string>): TextBlock {
  const target = dictionary[blockSource(block)];
  if (target === undefined) return block;

  const children: Span[] = [];
  const push = (text: string, marks: string[]) => {
    if (text) children.push({ _type: "span", _key: `t${children.length}`, text, marks });
  };
  let end = 0;
  for (const match of target.matchAll(/<(\d+)>([\s\S]*?)<\/\1>|<(\d+)\/>/g)) {
    push(target.slice(end, match.index), []);
    if (match[3] !== undefined) {
      const object = block.children[Number(match[3])];
      if (object) children.push(object);
    } else {
      push(match[2], block.children[Number(match[1])]?.marks ?? []);
    }
    end = match.index + match[0].length;
  }
  push(target.slice(end), []);
  return { ...block, children };
}

function translate(value: unknown, dictionary: Record<string, string>): unknown {
  if (typeof value === "string") return dictionary[value] ?? value;
  if (Array.isArray(value)) return value.map((item) => translate(item, dictionary));
  if (value === null || typeof value !== "object") return value;
  if (isTextBlock(value)) return translateBlock(value, dictionary);
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      SKIPPED_KEYS.has(key) ? child : translate(child, dictionary),
    ]),
  );
}

/** La bio a ses deux langues dans Sanity. Sans version française, le dictionnaire traduit l'anglais. */
export function localizedBio(
  profile: { bio: string | null; bioFr: string | null },
  locale: Locale,
): string | null {
  return (locale === "fr" && profile.bioFr) || profile.bio;
}

/** Le résultat d'une requête Sanity, dans la langue demandée. */
export function localize<T>(data: T, locale: Locale): T {
  const dictionary = DICTIONARIES[locale];
  if (locale === DEFAULT_LOCALE || !dictionary) return data;
  return translate(data, dictionary) as T;
}
