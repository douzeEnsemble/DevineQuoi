import { LIMITS } from "../../shared/types";
import type { AdminQuestion, QuestionInput, QuestionKind } from "../../shared/types";
import { h, replaceChildren } from "../lib/dom";
import { questionId } from "../lib/id";

export interface QuestionEditor {
  element: HTMLFormElement;
  edit(question: AdminQuestion): void;
}

// Formulaire d'ajout et de modification d'une question (partie en brouillon).
// L'état vit ici, pas dans la vue : l'arrivée d'une vue du serveur ne vide pas
// ce qu'on est en train de taper.
export function questionEditor(onSubmit: (input: QuestionInput, editing: boolean) => void): QuestionEditor {
  // Valeurs posées par reset(), appelé une fois le formulaire construit.
  let editingId: string | null;
  let kind: QuestionKind;
  let answers: string[];
  let correct: number;

  const heading = h("h3");
  const text = h("textarea", { id: "q-text", rows: "2", maxlength: String(LIMITS.question), required: true });
  const kindSelect = h(
    "select",
    { id: "q-kind" },
    h("option", { value: "quiz" }, "Quiz (une bonne réponse)"),
    h("option", { value: "poll" }, "Sondage (pas de bonne réponse)"),
  );
  const rows = h("div", { class: "answer-rows" });
  const add = h("button", { type: "button", class: "btn" }, "Ajouter une réponse");
  const error = h("p", { class: "error", role: "alert" });
  const submit = h("button", { type: "submit", class: "btn primary" });
  const cancel = h("button", { type: "button", class: "btn" }, "Annuler");
  const element = h(
    "form",
    { class: "editor", novalidate: true },
    heading,
    h("label", { for: "q-text" }, "Question"),
    text,
    h("label", { for: "q-kind" }, "Type"),
    kindSelect,
    h("fieldset", {}, h("legend", {}, "Réponses proposées"), rows, add),
    error,
    h("div", { class: "actions" }, submit, cancel),
  );

  function renderRows(): void {
    replaceChildren(
      rows,
      ...answers.map((value, index) => {
        const input = h("input", { type: "text", "aria-label": `Réponse ${index + 1}`, maxlength: String(LIMITS.answer), value });
        input.addEventListener("input", () => {
          answers[index] = input.value;
        });
        const radio = h("input", { type: "radio", name: "q-correct", "aria-label": `La réponse ${index + 1} est la bonne`, checked: index === correct, hidden: kind === "poll" });
        radio.addEventListener("change", () => {
          correct = index;
        });
        const remove = h("button", { type: "button", class: "btn", "aria-label": `Retirer la réponse ${index + 1}`, disabled: answers.length <= LIMITS.minAnswers }, "✕");
        remove.addEventListener("click", () => {
          answers.splice(index, 1);
          correct = Math.min(correct, answers.length - 1);
          renderRows();
        });
        return h("div", { class: "answer-row" }, radio, input, remove);
      }),
    );
    add.disabled = answers.length >= LIMITS.maxAnswers;
  }

  function reset(): void {
    editingId = null;
    kind = "quiz";
    answers = ["", ""];
    correct = 0;
    text.value = "";
    kindSelect.value = "quiz";
    heading.textContent = "Nouvelle question";
    submit.textContent = "Ajouter la question";
    cancel.hidden = true;
    error.textContent = "";
    renderRows();
  }

  kindSelect.addEventListener("change", () => {
    kind = kindSelect.value as QuestionKind;
    renderRows();
  });
  add.addEventListener("click", () => {
    answers.push("");
    renderRows();
  });
  cancel.addEventListener("click", reset);

  element.addEventListener("submit", (event) => {
    event.preventDefault();
    const cleaned = answers.map((answer) => answer.replace(/\s+/g, " ").trim());
    if (text.value.trim() === "" || cleaned.some((answer) => answer === "")) {
      error.textContent = "Renseigne la question et chaque réponse.";
    } else if (new Set(cleaned).size !== cleaned.length) {
      error.textContent = "Deux réponses sont identiques.";
    } else {
      onSubmit(
        { id: editingId ?? questionId(), text: text.value, kind, answers: cleaned, correct: kind === "quiz" ? correct : null },
        editingId !== null,
      );
      reset();
    }
  });

  reset();

  return {
    element,
    edit(question) {
      editingId = question.id;
      kind = question.kind;
      answers = [...question.answers];
      correct = question.correct ?? 0;
      text.value = question.text;
      kindSelect.value = question.kind;
      heading.textContent = "Modifier la question";
      submit.textContent = "Enregistrer";
      cancel.hidden = false;
      error.textContent = "";
      renderRows();
      text.focus();
    },
  };
}
