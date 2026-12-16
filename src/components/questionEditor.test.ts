// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminQuestion } from "../../shared/types";
import { questionEditor } from "./questionEditor";

const onSubmit = vi.fn();

function setup() {
  const editor = questionEditor(onSubmit);
  document.body.replaceChildren(editor.element);
  const q = <T extends HTMLElement>(selector: string) => editor.element.querySelector<T>(selector)!;
  const inputs = () => Array.from(editor.element.querySelectorAll<HTMLInputElement>('input[type="text"]'));
  const radios = () => Array.from(editor.element.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    el.value = value;
    el.dispatchEvent(new Event("input"));
  };
  const submit = () => editor.element.dispatchEvent(new Event("submit", { cancelable: true }));
  const button = (label: string) => Array.from(editor.element.querySelectorAll("button")).find((b) => b.textContent === label)!;
  return { editor, q, inputs, radios, type, submit, button };
}

const existing: AdminQuestion = {
  id: "q1abcd9z",
  text: "Que voit-on ?",
  kind: "quiz",
  answers: ["Un chat", "Un chien", "Un lapin"],
  correct: 2,
  closed: false,
  revealed: false,
  counts: [0, 0, 0],
  answered: 0,
};

beforeEach(() => onSubmit.mockReset());

describe("questionEditor", () => {
  it("démarre sur une question vide de type quiz avec deux réponses", () => {
    const { q, inputs, radios, button } = setup();
    expect(q("h3").textContent).toBe("Nouvelle question");
    expect(q<HTMLTextAreaElement>("textarea").value).toBe("");
    expect(q<HTMLSelectElement>("select").value).toBe("quiz");
    expect(inputs().map((i) => i.getAttribute("aria-label"))).toEqual(["Réponse 1", "Réponse 2"]);
    expect(radios().map((r) => r.checked)).toEqual([true, false]);
    expect(button("Annuler").hidden).toBe(true);
    expect(button("Ajouter la question").type).toBe("submit");
    expect(Array.from(document.querySelectorAll<HTMLButtonElement>("button[aria-label^='Retirer']")).every((b) => b.disabled)).toBe(true);
  });

  it("envoie une question complète avec un identifiant généré, puis se vide", () => {
    const { q, inputs, radios, type, submit } = setup();
    type(q<HTMLTextAreaElement>("textarea"), "Quel objet ?");
    type(inputs()[0], "  Un   chat ");
    type(inputs()[1], "Un chien");
    radios()[1].checked = true;
    radios()[1].dispatchEvent(new Event("change"));
    submit();
    expect(onSubmit).toHaveBeenCalledOnce();
    const [input, editing] = onSubmit.mock.calls[0];
    expect(input).toEqual({ id: expect.stringMatching(/^[a-z0-9]{8}$/), text: "Quel objet ?", kind: "quiz", answers: ["Un chat", "Un chien"], correct: 1 });
    expect(editing).toBe(false);
    expect(q<HTMLTextAreaElement>("textarea").value).toBe("");
    expect(inputs().map((i) => i.value)).toEqual(["", ""]);
    expect(radios().map((r) => r.checked)).toEqual([true, false]);
  });

  it("empêche l'envoi natif du formulaire", () => {
    const { q, inputs, type, editor } = setup();
    type(q<HTMLTextAreaElement>("textarea"), "Q");
    type(inputs()[0], "A");
    type(inputs()[1], "B");
    const event = new Event("submit", { cancelable: true });
    editor.element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("refuse une question ou une réponse vide, ou deux réponses identiques", () => {
    const { q, inputs, type, submit } = setup();
    submit();
    expect(q(".error").textContent).toBe("Renseigne la question et chaque réponse.");
    type(q<HTMLTextAreaElement>("textarea"), "Q");
    type(inputs()[0], "A");
    type(inputs()[1], "   ");
    submit();
    expect(q(".error").textContent).toBe("Renseigne la question et chaque réponse.");
    type(q<HTMLTextAreaElement>("textarea"), "   ");
    type(inputs()[1], "B");
    submit();
    expect(q(".error").textContent).toBe("Renseigne la question et chaque réponse.");
    type(q<HTMLTextAreaElement>("textarea"), "Q");
    type(inputs()[1], " a  ".replace("a", "A"));
    submit();
    expect(q(".error").textContent).toBe("Deux réponses sont identiques.");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(inputs()[0].value).toBe("A");
    type(inputs()[1], "B");
    submit();
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(q(".error").textContent).toBe("");
  });

  it("ajoute et retire des réponses dans les limites, en gardant la saisie", () => {
    const { q, inputs, radios, type, button } = setup();
    type(inputs()[0], "A");
    type(inputs()[1], "B");
    const add = button("Ajouter une réponse");
    for (let i = 0; i < 6; i++) add.click();
    expect(inputs()).toHaveLength(8);
    expect(add.disabled).toBe(true);
    expect(inputs().slice(0, 2).map((i) => i.value)).toEqual(["A", "B"]);
    expect(q("input[aria-label='Réponse 8']").getAttribute("maxlength")).toBe("80");
    radios()[7].checked = true;
    radios()[7].dispatchEvent(new Event("change"));
    document.querySelector<HTMLButtonElement>("button[aria-label='Retirer la réponse 8']")!.click();
    expect(inputs()).toHaveLength(7);
    expect(radios().map((r) => r.checked).lastIndexOf(true)).toBe(6);
    expect(add.disabled).toBe(false);
    document.querySelector<HTMLButtonElement>("button[aria-label='Retirer la réponse 1']")!.click();
    expect(inputs().map((i) => i.value).slice(0, 2)).toEqual(["B", ""]);
    for (let i = 0; i < 5; i++) document.querySelector<HTMLButtonElement>("button[aria-label='Retirer la réponse 1']")!.click();
    expect(inputs()).toHaveLength(2);
    expect(document.querySelector<HTMLButtonElement>("button[aria-label='Retirer la réponse 1']")!.disabled).toBe(true);
  });

  it("masque la bonne réponse pour un sondage et n'en envoie pas", () => {
    const { q, inputs, radios, type, submit } = setup();
    const select = q<HTMLSelectElement>("select");
    select.value = "poll";
    select.dispatchEvent(new Event("change"));
    expect(radios().every((r) => r.hidden)).toBe(true);
    type(q<HTMLTextAreaElement>("textarea"), "Q");
    type(inputs()[0], "A");
    type(inputs()[1], "B");
    submit();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ kind: "poll", correct: null });
    expect(q<HTMLSelectElement>("select").value).toBe("quiz");
    select.value = "quiz";
    select.dispatchEvent(new Event("change"));
    expect(radios().every((r) => !r.hidden)).toBe(true);
  });

  it("charge une question pour la modifier, puis la renvoie avec son identifiant", () => {
    const { editor, q, inputs, radios, type, submit, button } = setup();
    editor.edit(existing);
    expect(q("h3").textContent).toBe("Modifier la question");
    expect(q<HTMLTextAreaElement>("textarea").value).toBe("Que voit-on ?");
    expect(inputs().map((i) => i.value)).toEqual(["Un chat", "Un chien", "Un lapin"]);
    expect(radios().map((r) => r.checked)).toEqual([false, false, true]);
    expect(button("Enregistrer").type).toBe("submit");
    expect(button("Annuler").hidden).toBe(false);
    expect(document.activeElement).toBe(q("textarea"));
    type(inputs()[0], "Un chaton");
    submit();
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chaton", "Un chien", "Un lapin"], correct: 2 }, true);
    expect(q("h3").textContent).toBe("Nouvelle question");
    expect(button("Ajouter la question")).toBeDefined();
  });

  it("charge un sondage sans bonne réponse, la première étant cochée par défaut", () => {
    const { editor, q, radios } = setup();
    editor.edit({ ...existing, kind: "poll", correct: null });
    expect(q<HTMLSelectElement>("select").value).toBe("poll");
    expect(radios().map((r) => r.checked)).toEqual([true, false, false]);
  });

  it("annule une modification et efface l'erreur affichée", () => {
    const { editor, q, button, submit } = setup();
    submit();
    editor.edit(existing);
    expect(q(".error").textContent).toBe("");
    button("Annuler").click();
    expect(q("h3").textContent).toBe("Nouvelle question");
    expect(q<HTMLTextAreaElement>("textarea").value).toBe("");
    expect(button("Annuler").hidden).toBe(true);
    submit();
    expect(q(".error").textContent).not.toBe("");
    editor.edit(existing);
    expect(q(".error").textContent).toBe("");
    button("Annuler").click();
    expect(q(".error").textContent).toBe("");
  });
});

describe("structure", () => {
  it("a une structure exacte à vide, en sondage et en modification", () => {
    const { editor } = setup();
    expect(editor.element.outerHTML).toMatchInlineSnapshot(`"<form class="editor" novalidate=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" rows="2" maxlength="200" required=""></textarea><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées</legend><div class="answer-rows"><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn primary">Ajouter la question</button><button type="button" class="btn" hidden="">Annuler</button></div></form>"`);
    const select = editor.element.querySelector("select")!;
    select.value = "poll";
    select.dispatchEvent(new Event("change"));
    expect(editor.element.outerHTML).toMatchInlineSnapshot(`"<form class="editor" novalidate=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" rows="2" maxlength="200" required=""></textarea><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées</legend><div class="answer-rows"><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked="" hidden=""><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne" hidden=""><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn primary">Ajouter la question</button><button type="button" class="btn" hidden="">Annuler</button></div></form>"`);
    editor.edit(existing);
    expect(editor.element.outerHTML).toMatchInlineSnapshot(`"<form class="editor" novalidate=""><h3>Modifier la question</h3><label for="q-text">Question</label><textarea id="q-text" rows="2" maxlength="200" required=""></textarea><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées</legend><div class="answer-rows"><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne"><input type="text" aria-label="Réponse 1" maxlength="80" value="Un chat"><button type="button" class="btn" aria-label="Retirer la réponse 1">✕</button></div><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"><input type="text" aria-label="Réponse 2" maxlength="80" value="Un chien"><button type="button" class="btn" aria-label="Retirer la réponse 2">✕</button></div><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 3 est la bonne" checked=""><input type="text" aria-label="Réponse 3" maxlength="80" value="Un lapin"><button type="button" class="btn" aria-label="Retirer la réponse 3">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn primary">Enregistrer</button><button type="button" class="btn">Annuler</button></div></form>"`);
  });
});
