import type { PlayerQuestion } from "../../shared/types";
import { notifyPanel } from "../components/notifyPanel";
import { h } from "../lib/dom";
import { enableNotifications } from "../lib/push";
import { browserPushDeps } from "../lib/pushBrowser";
import { routeHash } from "../lib/route";
import type { Deps } from "./deps";
import { mountPlayerPage } from "./playerPage";
import { nextQuestion } from "./question";

function status(question: PlayerQuestion): string {
  if (question.revealed) return "Résultat dévoilé";
  if (question.choice !== null) return "Répondu";
  return question.closed ? "Réponses closes" : "À répondre";
}

// Vue d'ensemble de la partie pour un joueur : parcours des questions dans
// l'ordre de son choix, score, classement une fois ouvert.
export function mountGame(root: HTMLElement, code: string, deps: Deps): () => void {
  return mountPlayerPage(root, {
    code,
    deps,
    title: (view) => view.title,
    key: (view) => JSON.stringify(view),
    body: (view, { profile }) => {
      if (!view.started) return [h("h1", {}, view.title), h("p", {}, "La partie n'a pas encore commencé. Cette page se mettra à jour toute seule.")];
      const next = nextQuestion(view);
      return [
        h("h1", {}, view.title),
        view.score && view.score.total > 0 && h("p", { class: "verdict" }, `Ton score : ${view.score.points} sur ${view.score.total}.`),
        next && h("p", {}, h("a", { class: "btn primary", href: routeHash({ name: "question", code, questionId: next.id }) }, "Question suivante")),
        h("h2", {}, "Les questions"),
        h(
          "ol",
          { class: "plain-list" },
          ...view.questions.map((question) =>
            h("li", {}, h("a", { href: routeHash({ name: "question", code, questionId: question.id }) }, question.text), " ", h("span", { class: "badge" }, status(question))),
          ),
        ),
        view.leaderboard &&
          h(
            "section",
            {},
            h("h2", {}, "Classement"),
            h("ol", {}, ...view.leaderboard.map((entry) => h("li", {}, `${entry.name} : ${entry.points}`))),
          ),
        view.me !== null && notifyPanel(code, () => enableNotifications(browserPushDeps(code, profile.id))),
      ];
    },
  });
}
