import type { Child } from "./dom";
import { fr } from "./typo";

// Mise en forme des questions et des réponses : un markdown en ligne, limité
// à ce qui se saisit sur un téléphone. Jamais d'innerHTML : le texte est
// parsé en arbre, puis construit nœud par nœud (SEC-05), donc rien de saisi
// n'est interprété comme du HTML.
//
//   **gras**   *italique*   __souligné__   ~~barré~~   `code`
//   \* \_ \~ \` \\ : le signe, tel quel.
type Part = string | { tag: "strong" | "em" | "u" | "s" | "code"; children: Part[] };

const MARKS: { open: string; tag: "strong" | "em" | "u" | "s" | "code" }[] = [
  { open: "**", tag: "strong" },
  { open: "__", tag: "u" },
  { open: "~~", tag: "s" },
  { open: "*", tag: "em" },
  { open: "`", tag: "code" },
];
const ESCAPABLE = "*_~`\\";

// Fermeture d'une marque : après du texte (jamais après une espace) et, pour « * », pas contre un autre « * ».
function closing(text: string, mark: string, from: number): number {
  for (let at = text.indexOf(mark, from); at !== -1; at = text.indexOf(mark, at + 1)) {
    if (text[at - 1] === "\\" || /\s/.test(text[at - 1])) continue;
    if (mark === "*" && (text[at + 1] === "*" || text[at - 1] === "*")) continue;
    return at;
  }
  return -1;
}

function parse(text: string): Part[] {
  const parts: Part[] = [];
  let plain = "";
  const flush = () => {
    if (plain) parts.push(plain);
    plain = "";
  };
  for (let i = 0; i < text.length; ) {
    if (text[i] === "\\" && i + 1 < text.length && ESCAPABLE.includes(text[i + 1])) {
      plain += text[i + 1];
      i += 2;
      continue;
    }
    const mark = MARKS.find(({ open }) => text.startsWith(open, i) && i + open.length < text.length && !/\s/.test(text[i + open.length]));
    const end = mark ? closing(text, mark.open, i + mark.open.length + 1) : -1;
    if (mark && end !== -1) {
      flush();
      const inner = text.slice(i + mark.open.length, end);
      parts.push({ tag: mark.tag, children: mark.tag === "code" ? [inner] : parse(inner) });
      i = end + mark.open.length;
    } else {
      plain += text[i];
      i += 1;
    }
  }
  flush();
  return parts;
}

function build(parts: Part[]): Node[] {
  return parts.map((part) => {
    if (typeof part === "string") return document.createTextNode(fr(part));
    const element = document.createElement(part.tag);
    element.append(...build(part.children));
    return element;
  });
}

function strip(parts: Part[]): string {
  return parts.map((part) => (typeof part === "string" ? part : strip(part.children))).join("");
}

// Pour une page : le texte mis en forme, prêt à passer à `h(…)`.
export function md(text: string): Child[] {
  return build(parse(text));
}

// Pour ce qui n'est pas du HTML (titre de l'onglet, annonce, champ) : le même texte, sans les signes.
export function plain(text: string): string {
  return strip(parse(text));
}
