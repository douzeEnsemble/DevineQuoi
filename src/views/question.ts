import type { PlayerQuestion, PlayerView } from "../../shared/types";
import { notifyPanel } from "../components/notifyPanel";
import { resultList } from "../components/results";
import { h } from "../lib/dom";
import { answerOrder } from "../lib/order";
import type { Child } from "../lib/dom";
import { agreeText } from "../lib/percent";
import { enableNotifications } from "../lib/push";
import { browserPushDeps } from "../lib/pushBrowser";
import { routeHash } from "../lib/route";
import type { Deps } from "./deps";
import { mountPlayerPage } from "./playerPage";

const link = (code: string, label: string, hash = routeHash({ name: "game", code })) => h("a", { href: hash }, label);

// Prochaine question à laquelle je peux encore répondre.
export function nextQuestion(view: PlayerView, currentId?: string): PlayerQuestion | undefined {
  return view.questions.find((question) => question.id !== currentId && question.choice === null && !question.closed);
}

// Ordre dans lequel ce joueur voit les réponses (indices d'origine).
function displayOrder(question: PlayerQuestion, code: string): number[] {
  return question.shuffle ? answerOrder(code, question.id, question.answers.length) : question.answers.map((_, index) => index);
}

function answerForm(question: PlayerQuestion, order: number[], send: (index: number) => void): HTMLFormElement {
  const form = h(
    "form",
    {},
    h(
      "fieldset",
      {},
      h("legend", { class: "visually-hidden" }, "Choisis ta réponse"),
      ...order.map((index) =>
        h("label", { class: "choice" }, h("input", { type: "radio", name: "choice", value: String(index), required: true }), h("span", {}, question.answers[index])),
      ),
    ),
    h("button", { type: "submit", class: "btn primary" }, "Valider ma réponse"),
    h("p", { class: "hint" }, "Tu ne pourras plus la changer."),
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const chosen = form.querySelector<HTMLInputElement>("input:checked");
    if (chosen === null) return;
    form.querySelector("button")!.disabled = true;
    send(Number(chosen.value));
  });
  return form;
}

function questionBody(view: PlayerView, question: PlayerQuestion, code: string, profileId: string, send: (index: number) => void): Child[] {
  const next = nextQuestion(view, question.id);
  const nav = h(
    "p",
    { class: "nav-links" },
    next && h("a", { class: "btn primary", href: routeHash({ name: "question", code, questionId: next.id }) }, "Question suivante"),
    link(code, "Toutes les questions"),
  );
  const head = [h("p", { class: "kicker" }, view.title), h("h1", {}, question.text)];

  if (question.result) {
    const { counts, correct } = question.result;
    const verdict =
      question.choice === null
        ? "Tu n'as pas répondu à cette question."
        : correct === null
          ? "Merci d'avoir répondu !"
          : question.choice === correct
            ? "Bonne réponse !"
            : `Raté : la bonne réponse était « ${question.answers[correct]} ».`;
    return [...head, h("p", { class: "verdict" }, verdict), resultList(question.answers, counts, { correct, mine: question.choice, order: displayOrder(question, code) }), nav];
  }
  if (question.choice !== null) {
    return [
      ...head,
      h("p", { class: "verdict" }, `Ta réponse : ${question.answers[question.choice]}`),
      h("p", {}, question.agree ? agreeText(question.agree) : "Pas encore assez de réponses pour comparer."),
      h("p", {}, "Le résultat sera dévoilé plus tard par l'organisateur."),
      notifyPanel(code, () => enableNotifications(browserPushDeps(code, profileId))),
      nav,
    ];
  }
  if (question.closed) return [...head, h("p", {}, "Les réponses à cette question sont closes."), nav];
  return [...head, answerForm(question, displayOrder(question, code), send), nav];
}

export function mountQuestion(root: HTMLElement, code: string, questionId: string, deps: Deps): () => void {
  return mountPlayerPage(root, {
    code,
    deps,
    title: (view) => view.questions.find((question) => question.id === questionId)?.text ?? view.title,
    key: (view) => JSON.stringify([view.started, view.me, view.questions.find((question) => question.id === questionId), nextQuestion(view, questionId)?.id]),
    body: (view, { profile, send }) => {
      const question = view.questions.find((candidate) => candidate.id === questionId);
      if (!view.started) {
        return [h("h1", {}, view.title), h("p", {}, "La partie n'a pas encore commencé. Cette page se mettra à jour toute seule."), link(code, "Voir la partie")];
      }
      if (!question) {
        return [h("h1", {}, "Question introuvable"), h("p", {}, "Cette question n'existe pas dans cette partie."), link(code, "Voir toutes les questions")];
      }
      return questionBody(view, question, code, profile.id, (choice) => send({ type: "answer", playerId: profile.id, questionId, choice }));
    },
  });
}
