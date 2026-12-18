// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { resultList } from "./results";

describe("resultList", () => {
  it("affiche chaque réponse avec son décompte et son pourcentage", () => {
    const list = resultList(["Un chat", "Un chien"], [1, 3], { correct: null, mine: null });
    expect(list.outerHTML).toBe(
      '<ul class="results">' +
        '<li class="result"><span class="result-label">Un chat</span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:25%"></span></span><span class="result-count">1 (25 %)</span></li>' +
        '<li class="result"><span class="result-label">Un chien</span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:75%"></span></span><span class="result-count">3 (75 %)</span></li>' +
        "</ul>",
    );
  });

  it("dit la bonne réponse et la mienne en toutes lettres", () => {
    const [first, second, third] = resultList(["A", "B", "C"], [0, 2, 0], { correct: 1, mine: 0 }).children;
    expect(first.className).toBe("result is-mine");
    expect(first.textContent).toBe("ATa réponse0 (0 %)");
    expect(second.className).toBe("result is-correct");
    expect(second.textContent).toBe("B✓ Bonne réponse2 (100 %)");
    expect(third.className).toBe("result");
  });

  it("cumule les deux marques quand on a trouvé", () => {
    const item = resultList(["A", "B"], [1, 0], { correct: 0, mine: 0 }).children[0];
    expect(item.className).toBe("result is-correct is-mine");
    expect(item.querySelectorAll(".badge")).toHaveLength(2);
  });

  it("n'affiche aucun pourcentage fantaisiste sans réponse", () => {
    const list = resultList(["A", "B"], [0, 0], { correct: null, mine: null });
    expect(list.textContent).toBe("A0 (0 %)B0 (0 %)");
  });
});

describe("ordre d'affichage", () => {
  it("suit l'ordre donné, en gardant décomptes et marques attachés à la bonne réponse", () => {
    const items = Array.from(resultList(["A", "B", "C"], [5, 1, 4], { correct: 0, mine: 2, order: [2, 0, 1] }).children);
    expect(items.map((item) => item.textContent)).toEqual(["CTa réponse4 (40 %)", "A✓ Bonne réponse5 (50 %)", "B1 (10 %)"]);
    expect(items.map((item) => item.className)).toEqual(["result is-mine", "result is-correct", "result"]);
  });
});

describe("résultats : étiquettes", () => {
  it("pose les pastilles « Bonne réponse » et « Ta réponse » dans un conteneur dédié", () => {
    const [first, second, third] = resultList(["A", "B", "C"], [0, 2, 0], { correct: 1, mine: 0 }).children;
    expect(first.querySelector(".result-tags")!.textContent).toBe("Ta réponse");
    expect(second.querySelector(".result-tags")!.textContent).toBe("✓ Bonne réponse");
    expect(third.querySelector(".result-tags")).toBeNull();
  });
});

describe("résultats : classe has-correct", () => {
  it("n'est posée que s'il y a une bonne réponse, pour effacer les barres des autres", () => {
    expect(resultList(["A", "B"], [1, 1], { correct: 0, mine: null }).className).toBe("results has-correct");
    expect(resultList(["A", "B"], [1, 1], { correct: null, mine: null }).className).toBe("results");
  });
});

describe("résultats : mise en forme", () => {
  it("met en forme les réponses", () => {
    const list = resultList(["Un **chat**", "Un __chien__"], [0, 0], { correct: null, mine: null });
    expect(Array.from(list.querySelectorAll(".result-label")).map((label) => label.innerHTML)).toEqual(["Un <strong>chat</strong>", "Un <u>chien</u>"]);
  });
});
