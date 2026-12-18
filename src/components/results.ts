import { percent } from "../lib/percent";
import { h } from "../lib/dom";
import { md } from "../lib/markdown";

export interface ResultOptions {
  correct: number | null;
  // Ma réponse (côté joueur) ; null côté organisateur.
  mine: number | null;
  // Ordre d'affichage (indices d'origine) ; par défaut, celui de l'organisateur.
  order?: number[];
}

// Répartition des réponses. La bonne réponse et la mienne sont dites en
// toutes lettres : jamais la couleur seule (A11Y-05).
export function resultList(answers: string[], counts: number[], { correct, mine, order }: ResultOptions): HTMLElement {
  const total = counts.reduce((sum, count) => sum + count, 0);
  return h(
    "ul",
    // Avec une bonne réponse, seule sa barre est pleine ; les autres s'effacent.
    { class: correct === null ? "results" : "results has-correct" },
    ...(order ?? answers.map((_, index) => index)).map((index) => {
      const answer = answers[index];
      const share = percent(counts[index], total);
      return h(
        "li",
        { class: `result${index === correct ? " is-correct" : ""}${index === mine ? " is-mine" : ""}` },
        h("span", { class: "result-label" }, ...md(answer)),
        (index === correct || index === mine) && h("span", { class: "result-tags" }, index === correct && h("span", { class: "badge" }, "✓ Bonne réponse"), index === mine && h("span", { class: "badge" }, "Ta réponse")),
        h("span", { class: "result-track", "aria-hidden": "true" }, h("span", { class: "result-bar", style: `--w:${share}%` })),
        h("span", { class: "result-count" }, `${counts[index]} (${share} %)`),
      );
    }),
  );
}
