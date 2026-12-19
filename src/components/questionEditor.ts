import { LIMITS } from "../../shared/types";
import type { AdminQuestion, QuestionInput, QuestionKind } from "../../shared/types";
import { h, replaceChildren } from "../lib/dom";
import { questionId } from "../lib/id";
import { plain } from "../lib/markdown";
import { fr } from "../lib/typo";

export interface QuestionEditor {
  // Le bouton « Ajouter une question » et le formulaire, ensemble.
  element: HTMLElement;
  form: HTMLFormElement;
  // `number` : sa place dans la liste (à partir de 1), la même que sur sa carte et sur son QR code.
  edit(question: AdminQuestion, number: number): void;
  // Tant qu'il y a des questions, le formulaire reste replié derrière son bouton :
  // ouvert sans rien à remplir, il ferait croire qu'il en manque une.
  setHasQuestions(has: boolean): void;
  // Partie démarrée : on n'ajoute plus, le formulaire ne s'ouvre que pour corriger une question.
  setStarted(started: boolean): void;
  // Du texte saisi, ou une modification, qui n'est pas encore enregistré.
  isDirty(): boolean;
}

// Formulaire d'ajout et de modification d'une question (partie en brouillon).
// L'état vit ici, pas dans la vue : l'arrivée d'une vue du serveur ne vide pas
// ce qu'on est en train de taper.
// `onClose` : le formulaire vient de se refermer (modification enregistrée ou annulée), pour ramener le regard à la carte.
export function questionEditor(onSubmit: (input: QuestionInput, editing: boolean) => void, onClose: (editedId: string | null, saved: boolean) => void = () => {}): QuestionEditor {
  // Valeurs posées par reset(), appelé une fois le formulaire construit.
  let editingId: string | null;
  let kind: QuestionKind;
  let answers: string[];
  let correct: number;
  let shuffle: boolean;
  let hasQuestions = false;
  let started = false;
  let place: string;
  let opened: boolean;
  let baseline: string;

  const heading = h("h3");
  const text = h("textarea", { id: "q-text", "aria-describedby": "q-format", rows: "2", maxlength: String(LIMITS.question), required: true });
  const kindSelect = h(
    "select",
    { id: "q-kind" },
    h("option", { value: "quiz" }, "Quiz (une bonne réponse)"),
    h("option", { value: "poll" }, "Sondage (pas de bonne réponse)"),
  );
  const placeInput = h("input", { id: "q-place", type: "text", maxlength: String(LIMITS.place), placeholder: "Ex. sous l'escalier" });
  placeInput.addEventListener("input", () => {
    place = placeInput.value;
  });
  const placeBlock = h("details", { class: "place-block" }, h("summary", {}, "Où est l'objet ? (facultatif)"), h("label", { for: "q-place" }, "Imprimé sur la carte du QR code, jamais dans les questions"), placeInput);
  const shuffleBox = h("input", { id: "q-shuffle", type: "checkbox" });
  const rows = h("div", { class: "answer-rows" });
  const add = h("button", { type: "button", class: "btn" }, "Ajouter une réponse");
  const legend = h("legend");
  const unsaved = h("p", { class: "warning", role: "status" });
  const error = h("p", { class: "error", role: "alert" });
  const added = h("p", { class: "hint", role: "status" });
  const submit = h("button", { type: "submit" });
  const cancel = h("button", { type: "button", class: "btn" });
  const form = h(
    "form",
    { class: "editor", novalidate: true },
    heading,
    h("label", { for: "q-text" }, "Question"),
    text,
    h("p", { class: "format-help", id: "q-format" }, "Mise en forme, pour la question comme pour les réponses : **gras**, *italique*, __souligné__, ~~barré~~."),
    h("label", { for: "q-kind" }, "Type"),
    kindSelect,
    h("fieldset", {}, legend, rows, add),
    // Facultatif : replié, il n'alourdit pas chaque saisie.
    placeBlock,
    h("label", { class: "check", for: "q-shuffle" }, shuffleBox, h("span", {}, "Mélanger l'ordre des réponses, différemment pour chaque joueur")),
    unsaved,
    added,
    error,
    h("div", { class: "actions" }, submit, cancel),
  );
  const open = h("button", { type: "button", class: "btn" }, "Ajouter une question");
  const element = h("div", { class: "editor-wrap" }, open, form);

  const snapshot = () => JSON.stringify([editingId, text.value, kind, answers, correct, shuffle, place]);
  const isDirty = () => snapshot() !== baseline;

  function refresh(): void {
    form.hidden = started ? !opened : hasQuestions && !opened;
    open.hidden = started || !form.hidden;
    // Ouvert à côté de questions déjà saisies, le formulaire se referme : « Fermer » tant qu'il est vide, « Annuler » dès qu'il y a quelque chose à abandonner.
    const pending = editingId !== null || isDirty();
    cancel.hidden = !pending && !(hasQuestions && opened);
    cancel.textContent = pending ? "Annuler" : "Fermer";
    // « Ajouter » n'est le geste principal que tant qu'il n'y a aucune question : ensuite, c'est « Démarrer ».
    submit.className = hasQuestions && editingId === null ? "btn" : "btn primary";
    unsaved.textContent = isDirty() ? `Cette question n'est pas enregistrée : clique sur « ${submit.textContent} ».` : "";
  }

  function renderRows(): void {
    legend.textContent = kind === "quiz" ? "Réponses proposées (coche la bonne)" : "Réponses proposées";
    replaceChildren(
      rows,
      ...answers.map((value, index) => {
        const input = h("input", { type: "text", "aria-label": `Réponse ${index + 1}`, maxlength: String(LIMITS.answer), value });
        input.addEventListener("input", () => {
          answers[index] = input.value;
        });
        const radio = h("input", { type: "radio", name: "q-correct", "aria-label": `La réponse ${index + 1} est la bonne`, checked: index === correct });
        radio.addEventListener("change", () => {
          correct = index;
        });
        const remove = h("button", { type: "button", class: "btn", "aria-label": `Retirer la réponse ${index + 1}`, disabled: answers.length <= LIMITS.minAnswers }, "✕");
        remove.addEventListener("click", () => {
          answers.splice(index, 1);
          correct = Math.min(correct, answers.length - 1);
          renderRows();
        });
        // Le radio est dans un label : la zone à toucher fait 44 px, pas les 22 px de la pastille.
        return h("div", { class: "answer-row" }, h("label", { class: "radio-hit", hidden: kind === "poll" }, radio), input, remove);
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
    place = "";
    placeInput.value = "";
    placeBlock.open = false;
    opened = false;
    text.value = "";
    kindSelect.value = "quiz";
    shuffleBox.checked = false;
    heading.textContent = "Nouvelle question";
    submit.textContent = "Ajouter la question";
    error.textContent = "";
    added.textContent = "";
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
  // Corriger un champ efface l'erreur : elle ne contredit pas l'avertissement « pas enregistrée ».
  const onEdit = () => {
    error.textContent = "";
    added.textContent = "";
    for (const field of form.querySelectorAll("[aria-invalid]")) field.removeAttribute("aria-invalid");
    refresh();
  };
  form.addEventListener("input", onEdit);
  form.addEventListener("change", onEdit);
  open.addEventListener("click", () => {
    opened = true;
    refresh();
    text.focus();
  });
  cancel.addEventListener("click", () => {
    const abandoned = editingId;
    reset();
    onClose(abandoned, false);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const cleaned = answers.map((answer) => answer.replace(/\s+/g, " ").trim());
    if (text.value.trim() === "" || cleaned.some((answer) => answer === "")) {
      error.textContent = "Renseigne la question et chaque réponse.";
      // Le champ fautif est marqué et reçoit le focus : le message peut être sous le clavier.
      const empty = text.value.trim() === "" ? text : rows.querySelectorAll("input[type=text]")[cleaned.findIndex((answer) => answer === "")];
      empty.setAttribute("aria-invalid", "true");
      (empty as HTMLElement).focus();
    } else if (new Set(cleaned).size !== cleaned.length) {
      error.textContent = "Deux réponses sont identiques.";
    } else {
      onSubmit(
        { id: editingId ?? questionId(), text: text.value, kind, answers: cleaned, correct: kind === "quiz" ? correct : null, shuffle, place },
        editingId !== null,
      );
      // Après un ajout, le formulaire reste ouvert, remis sur « Quiz » (le cas courant, avec sa
      // bonne réponse visible) : on enchaîne les objets sans le rouvrir. Après une modification, il se replie.
      const adding = editingId === null;
      const savedId = editingId;
      reset();
      if (!adding) onClose(savedId, true);
      if (adding) {
        added.textContent = "Question ajoutée. Tu peux en saisir une autre.";
        opened = true;
        baseline = snapshot();
        renderRows();
        text.focus();
      }
    }
  });

  reset();

  return {
    element,
    form,
    edit(question, number) {
      editingId = question.id;
      kind = question.kind;
      answers = [...question.answers];
      correct = question.correct ?? 0;
      shuffle = question.shuffle;
      place = question.place;
      placeInput.value = question.place;
      placeBlock.open = question.place !== "";
      opened = true;
      text.value = question.text;
      kindSelect.value = question.kind;
      shuffleBox.checked = question.shuffle;
      heading.textContent = `Modifier la question ${number} : ${fr(plain(question.text))}`;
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
    setStarted(value) {
      // Au passage en « partie démarrée », un formulaire d'ajout resté ouvert se referme : plus rien à ajouter.
      if (value && !started) reset();
      started = value;
      refresh();
    },
    isDirty,
  };
}
