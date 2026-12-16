import { LIMITS } from "../../shared/types";
import type { AdminQuestion, QuestionInput, QuestionKind } from "../../shared/types";
import { h, replaceChildren } from "../lib/dom";
import { questionId } from "../lib/id";

export interface QuestionEditor {
  // Le bouton « Ajouter une question » et le formulaire, ensemble.
  element: HTMLElement;
  form: HTMLFormElement;
  edit(question: AdminQuestion): void;
  // Tant qu'il y a des questions, le formulaire reste replié derrière son bouton :
  // ouvert sans rien à remplir, il ferait croire qu'il en manque une.
  setHasQuestions(has: boolean): void;
  // Du texte saisi, ou une modification, qui n'est pas encore enregistré.
  isDirty(): boolean;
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
  let shuffle: boolean;
  let hasQuestions = false;
  let opened: boolean;
  let baseline: string;

  const heading = h("h3");
  const text = h("textarea", { id: "q-text", rows: "2", maxlength: String(LIMITS.question), required: true });
  const kindSelect = h(
    "select",
    { id: "q-kind" },
    h("option", { value: "quiz" }, "Quiz (une bonne réponse)"),
    h("option", { value: "poll" }, "Sondage (pas de bonne réponse)"),
  );
  const shuffleBox = h("input", { id: "q-shuffle", type: "checkbox" });
  const rows = h("div", { class: "answer-rows" });
  const add = h("button", { type: "button", class: "btn" }, "Ajouter une réponse");
  const unsaved = h("p", { class: "warning", role: "status" });
  const error = h("p", { class: "error", role: "alert" });
  const submit = h("button", { type: "submit", class: "btn primary" });
  const cancel = h("button", { type: "button", class: "btn" }, "Annuler");
  const form = h(
    "form",
    { class: "editor", novalidate: true },
    heading,
    h("label", { for: "q-text" }, "Question"),
    text,
    h("label", { for: "q-kind" }, "Type"),
    kindSelect,
    h("fieldset", {}, h("legend", {}, "Réponses proposées"), rows, add),
    h("label", { class: "check", for: "q-shuffle" }, shuffleBox, h("span", {}, "Mélanger l'ordre des réponses, différemment pour chaque joueur")),
    unsaved,
    error,
    h("div", { class: "actions" }, submit, cancel),
  );
  const open = h("button", { type: "button", class: "btn" }, "Ajouter une question");
  const element = h("div", { class: "editor-wrap" }, open, form);

  const snapshot = () => JSON.stringify([editingId, text.value, kind, answers, correct, shuffle]);
  const isDirty = () => snapshot() !== baseline;

  function refresh(): void {
    form.hidden = hasQuestions && !opened;
    open.hidden = !form.hidden;
    unsaved.textContent = isDirty() ? `Cette question n'est pas enregistrée : clique sur « ${submit.textContent} ».` : "";
  }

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
    refresh();
  }

  function reset(): void {
    editingId = null;
    kind = "quiz";
    answers = ["", ""];
    correct = 0;
    shuffle = false;
    opened = false;
    text.value = "";
    kindSelect.value = "quiz";
    shuffleBox.checked = false;
    heading.textContent = "Nouvelle question";
    submit.textContent = "Ajouter la question";
    error.textContent = "";
    baseline = snapshot();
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
  shuffleBox.addEventListener("change", () => {
    shuffle = shuffleBox.checked;
  });
  // Écouteurs du formulaire : ils passent après ceux des champs eux-mêmes, donc
  // l'état est à jour quand on le compare à l'état de départ.
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  open.addEventListener("click", () => {
    opened = true;
    refresh();
    text.focus();
  });
  cancel.addEventListener("click", reset);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const cleaned = answers.map((answer) => answer.replace(/\s+/g, " ").trim());
    if (text.value.trim() === "" || cleaned.some((answer) => answer === "")) {
      error.textContent = "Renseigne la question et chaque réponse.";
    } else if (new Set(cleaned).size !== cleaned.length) {
      error.textContent = "Deux réponses sont identiques.";
    } else {
      onSubmit(
        { id: editingId ?? questionId(), text: text.value, kind, answers: cleaned, correct: kind === "quiz" ? correct : null, shuffle },
        editingId !== null,
      );
      reset();
    }
  });

  reset();

  return {
    element,
    form,
    edit(question) {
      editingId = question.id;
      kind = question.kind;
      answers = [...question.answers];
      correct = question.correct ?? 0;
      shuffle = question.shuffle;
      opened = true;
      text.value = question.text;
      kindSelect.value = question.kind;
      shuffleBox.checked = question.shuffle;
      heading.textContent = "Modifier la question";
      submit.textContent = "Enregistrer";
      error.textContent = "";
      baseline = snapshot();
      renderRows();
      text.focus();
    },
    setHasQuestions(has) {
      hasQuestions = has;
      refresh();
    },
    isDirty,
  };
}
