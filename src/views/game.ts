import type { LeaderboardEntry, Outcome, PlayerQuestion, Score } from "../../shared/types";
import { notifyPanel } from "../components/notifyPanel";
import { h } from "../lib/dom";
import { fr } from "../lib/typo";
import { ordinal, ranked } from "../lib/rank";
import type { Child } from "../lib/dom";
import { enableNotifications } from "../lib/push";
import { browserPushDeps } from "../lib/pushBrowser";
import { routeHash } from "../lib/route";
import type { Deps } from "./deps";
import { mountPlayerPage } from "./playerPage";
import { md } from "../lib/markdown";

// Une fois dévoilée, la ligne dit mon bilan, tel que le serveur l'a jugé : on ne rouvre pas chaque question pour le savoir.
const OUTCOMES: Record<Outcome, string> = { won: "Réussie", missed: "Ratée", poll: "Résultat du sondage", none: "Pas répondu" };

function status(question: PlayerQuestion): string {
  if (question.result) return OUTCOMES[question.result.outcome];
  if (question.choice !== null) return "Répondu";
  return question.closed ? "Réponses fermées" : "À répondre";
}

// Le bilan reprend en petit la grammaire du tampon : plein pour réussi, en pointillés pour raté.
function statusClass(question: PlayerQuestion): string {
  const outcome = question.result?.outcome;
  return outcome === "won" ? " badge-won" : outcome === "missed" ? " badge-missed" : "";
}

// Le score dit aussi les quiz dévoilés restés sans réponse : sinon « 5 sur 6 » semble contredire six lignes réussies.
function scoreLine(score: Score): string {
  const missing = score.unanswered > 0 ? ` (${score.unanswered} sans réponse)` : "";
  return `Ton score : ${score.points} sur ${score.total} quiz${missing}.`;
}

// Ma place, dite en toutes lettres, et ma ligne marquée « (toi) » : le classement affiche
// le nom retenu par le serveur, qui peut différer de celui qu'on a saisi.
// Les égalités ne sont pas départagées : « 2e ex æquo », pas une place tirée de l'ordre alphabétique.
export function rankLine(leaderboard: LeaderboardEntry[], me: string | null): Child {
  const mine = ranked(leaderboard).find(({ entry }) => entry.name === me);
  if (!mine) return null;
  // Même grammaire que le tampon du verdict : le rang a la présence d'un résultat.
  // Plein pour le sommet du classement, en simple contour pour les autres places.
  // L'ordinal garde sa minuscule (« 1er », pas « 1ER ») : le suffixe sort des capitales du tampon.
  const stamp = h("p", { class: `stamp stamp-big${mine.rank === 1 ? " stamp-won" : ""}` }, `Tu es ${mine.rank}`, h("sup", {}, mine.rank === 1 ? "er" : "e"), ` sur ${leaderboard.length}`);
  // L'égalité se dit à côté du tampon, avec les noms : « à égalité sur 4 » se lisait mal dans le tampon.
  const others = ranked(leaderboard).filter((row) => row.rank === mine.rank && row.entry.name !== me).map((row) => row.entry.name);
  return h("div", {}, stamp, mine.tied && h("p", { class: "hint" }, `À égalité avec ${others.join(", ")}.`));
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
      const finished = view.questions.length > 0 && view.questions.every((question) => question.revealed);
      const answeredList = view.questions.filter((question) => question.choice !== null);
      const answered = answeredList.length;
      // Navigation coupée : on ne montre que ce à quoi le joueur a répondu, pas ce qui reste à trouver.
      // Une question dévoilée n'a plus rien à cacher : elle reste visible, même sans réponse, pour que le score se vérifie ligne à ligne.
      const free = view.navigation;
      const shown = free ? view.questions : view.questions.filter((question) => question.choice !== null || question.revealed);
      return [
        h("h1", {}, view.title),
        h("p", { class: "hint" }, `Code de la partie : ${code} · ${answered} question${answered > 1 ? "s" : ""} répondue${answered > 1 ? "s" : ""}${free ? ` sur ${view.questions.length}` : ""}`),
        // Le sommet de la page : le rang, dès que le classement est ouvert.
        view.leaderboard && rankLine(view.leaderboard, view.me),
        view.score && view.score.total > 0 && h("p", { class: "verdict" }, scoreLine(view.score)),
        finished && h("p", {}, "C'est fini : toutes les questions sont dévoilées. Merci d'avoir joué !"),
        finished && !view.leaderboard && h("p", { class: "hint" }, "Si l'organisateur ouvre le classement, il s'affichera ici : garde cette page."),
        h("h2", {}, free ? "Les questions" : "Mes réponses"),
        !free && answered === 0 && h("p", {}, "Tu n'as encore répondu à aucune question : scanne le QR code d'un objet."),
        shown.length > 0 &&
          h(
          "ol",
          { class: "plain-list" },
          ...shown.map((question) =>
            h(
              "li",
              { class: "row" },
              // Le même numéro que sur le QR code posé près de l'objet.
              // Le lien est en inline-flex (cible tactile) : sans l'enveloppe, chaque morceau de texte
              // deviendrait un élément flex et les espaces autour d'un **gras** disparaîtraient.
              h("a", { href: routeHash({ name: "question", code, questionId: question.id }) }, h("span", {}, fr(`Question ${view.questions.indexOf(question) + 1} · `), ...md(question.text))),
              // La première question encore à faire est signalée à la place de « À répondre » : une seule pastille.
              h("span", { class: "states" }, h("span", { class: `badge${statusClass(question)}` }, status(question))),
            ),
          ),
        ),
        view.leaderboard &&
          h(
            "section",
            {},
            h("h2", {}, "Classement"),
            h("p", { class: "hint" }, "Un point par bonne réponse à un quiz dévoilé ; les sondages ne comptent pas."),
            h("ul", { class: "plain-list ranking" }, ...ranked(view.leaderboard).map((row) => h("li", { class: row.entry.name === view.me ? "is-me" : "" }, `${ordinal(row)} · ${row.entry.name} : ${row.entry.points}${row.entry.name === view.me ? " (toi)" : ""}`))),
          ),
        view.me !== null && !finished && notifyPanel(code, () => enableNotifications(browserPushDeps(code, profile.id))),
      ];
    },
  });
}
