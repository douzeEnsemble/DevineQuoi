import type { PlayerQuestion, PlayerView } from "../../shared/types";
import { notifyPanel } from "../components/notifyPanel";
import { resultList } from "../components/results";
import { announce, h } from "../lib/dom";
import { fr } from "../lib/typo";
import { answerOrder } from "../lib/order";
import type { Child } from "../lib/dom";
import { agreeText } from "../lib/percent";
import { markResultSeen, seenResults } from "../lib/memo";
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

// Question ouverte, sans réponse, qui suit celle-ci dans l'ordre (en repartant du début au besoin) : celle qu'on propose en la passant.
export function skipTarget(view: PlayerView, currentId: string): PlayerQuestion | undefined {
  const at = view.questions.findIndex((question) => question.id === currentId);
  const ordered = [...view.questions.slice(at + 1), ...view.questions.slice(0, at)];
  return ordered.find((question) => question.choice === null && !question.closed);
}

// Ordre dans lequel ce joueur voit les réponses (indices d'origine).
function displayOrder(question: PlayerQuestion, code: string): number[] {
  return question.shuffle ? answerOrder(code, question.id, question.answers.length) : question.answers.map((_, index) => index);
}

const SUBMIT_LABEL = "Valider ma réponse";
export const SEND_TIMEOUT_MS = 8000;

function answerForm(question: PlayerQuestion, order: number[], send: (index: number) => void): HTMLFormElement {
  const submit = h("button", { type: "submit", class: "btn primary" }, SUBMIT_LABEL);
  // Le message est le nôtre, sous la liste des réponses : pas la bulle du navigateur.
  const missing = h("p", { class: "error", role: "alert" });
  const form = h(
    "form",
    { novalidate: true },
    h(
      "fieldset",
      { class: "choices" },
      h("legend", { class: "visually-hidden" }, "Choisis ta réponse"),
      ...order.map((index) =>
        h("label", { class: "choice" }, h("input", { type: "radio", name: "choice", value: String(index), required: true }), h("span", {}, question.answers[index])),
      ),
    ),
    missing,
    submit,
    h("p", { class: "hint" }, "Tu pourras la changer tant que la question est ouverte. Le résultat sera dévoilé plus tard par l'organisateur."),
  );
  form.addEventListener("change", () => {
    missing.textContent = "";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const chosen = form.querySelector<HTMLInputElement>("input:checked");
    if (chosen === null) {
      missing.textContent = "Choisis une réponse.";
      return;
    }
    submit.disabled = true;
    submit.textContent = "Envoi de ta réponse…";
    send(Number(chosen.value));
    // Pas de nouvelle vue du serveur : on le dit et on rend la main, la réponse n'est peut-être pas partie.
    setTimeout(() => {
      if (!form.isConnected) return;
      submit.disabled = false;
      submit.textContent = SUBMIT_LABEL;
      announce("Ta réponse n'a pas reçu de confirmation : vérifie ta connexion, puis valide de nouveau.");
    }, SEND_TIMEOUT_MS);
  });
  return form;
}

// Le téléphone passe à l'enfant suivant : le geste est sur l'écran, pas caché en bas de page.
function passPhone(): HTMLElement {
  const button = h("button", { type: "button", class: "link-button" }, "Passer le téléphone à un autre joueur");
  button.addEventListener("click", () => {
    const switcher = document.querySelector<HTMLDetailsElement>("details.switcher");
    if (switcher === null) return;
    switcher.open = true;
    switcher.querySelector("summary")!.focus();
  });
  return h("p", {}, button);
}

function questionBody(view: PlayerView, question: PlayerQuestion, code: string, profileId: string, send: (index: number) => void): Child[] {
  const next = nextQuestion(view, question.id);
  // « Question suivante » n'apparaît qu'une fois celle-ci traitée : le seul geste
  // proposé avant la réponse est de répondre.
  // Quand l'organisateur coupe la navigation, la page ne propose ni suite ni liste des questions : on scanne
  // l'objet suivant. Le joueur garde pourtant de quoi relire ce à quoi il a répondu, et seulement cela.
  const answeredAny = view.questions.some((candidate) => candidate.choice !== null);
  const navigation = (withNext: boolean) =>
    !view.navigation
      ? answeredAny && h("p", { class: "nav-links" }, h("a", { class: "btn", href: routeHash({ name: "game", code }) }, "Mes réponses"))
      : h(
      "p",
      { class: "nav-links" },
      withNext && next && h("a", { href: routeHash({ name: "question", code, questionId: next.id }) }, "Question suivante"),
      h("a", { class: "btn", href: routeHash({ name: "game", code }) }, "Toutes les questions"),
    );
  const total = view.questions.length;
  const position = view.questions.findIndex((candidate) => candidate.id === question.id) + 1;
  const head = [h("h1", { class: "question-title" }, fr(question.text)), h("p", { class: "hint" }, `Question ${position} sur ${total} · ${view.title}`)];

  if (question.result) {
    markResultSeen(code, question.id);
    const { counts, correct } = question.result;
    // Le verdict a le poids du billet d'attente : un tampon, puis le détail seulement s'il en faut un.
    // Deux formes, pas seulement deux mots : tampon plein pour une bonne réponse, tampon barré pour un raté.
    const won = question.choice !== null && question.choice === correct;
    const missed = question.choice !== null && correct !== null && question.choice !== correct;
    const stamp = question.choice === null ? "Pas de réponse" : correct === null ? "Merci d'avoir répondu" : won ? "Bonne réponse" : "Raté";
    const detail = missed ? `Pas cette fois : c'était « ${question.answers[correct]} ».` : null;
    return [...head, // Le grand tampon est réservé à un vrai verdict ; une issue sans enjeu (sondage, pas de réponse) reste sobre.
      h("p", { class: won || missed ? `stamp stamp-big${won ? " stamp-won" : " stamp-missed"}` : "stamp" }, stamp), detail && h("p", { class: "verdict" }, detail), resultList(question.answers, counts, { correct, mine: question.choice, order: displayOrder(question, code) }), navigation(true)];
  }
  if (question.choice !== null) {
    const done = view.questions.filter((candidate) => candidate.choice !== null).length;
    const current = question.choice;
    const ticket = h(
        "section",
        { class: "ticket" },
        h("p", { class: "stamp" }, "Réponse enregistrée"),
        h("p", { class: "verdict" }, `Ta réponse : ${question.answers[question.choice]}`),
        question.agree && h("p", {}, agreeText(question.agree)),
        h("p", {}, `Rendez-vous quand l'organisateur montrera les résultats. Tu as répondu à ${done} question${done > 1 ? "s" : ""} sur ${total}.`),
        passPhone(),
      );
    // Tant que la question est ouverte, on peut revenir sur sa réponse : le formulaire remplace le billet.
    if (!question.closed) {
      const change = h("button", { type: "button", class: "link-button" }, "Changer ma réponse");
      change.addEventListener("click", () => {
        const cancel = h("button", { type: "button", class: "link-button" }, "Garder ma réponse");
        const edit = h(
          "div",
          {},
          answerForm(question, displayOrder(question, code), (choice) => {
            // Même choix : le serveur n'a rien à renvoyer, on revient au billet.
            if (choice === current) edit.replaceWith(ticket);
            else send(choice);
          }),
          h("p", {}, cancel),
        );
        cancel.addEventListener("click", () => edit.replaceWith(ticket));
        ticket.replaceWith(edit);
        edit.querySelector("input")!.focus();
      });
      ticket.append(h("p", {}, change));
    }
    return [
      ...head,
      ticket,
      notifyPanel(code, () => enableNotifications(browserPushDeps(code, profileId))),
      navigation(true),
    ];
  }
  if (question.closed) return [...head, h("p", {}, "Les réponses à cette question sont fermées."), navigation(true)];
  const form = answerForm(question, displayOrder(question, code), send);
  const target = skipTarget(view, question.id);
  const links = navigation(false);
  // Avec la liste des questions : on passe à la suivante. Sans elle : la page se met en retrait et se rouvre d'un geste, ou en scannant de nouveau.
  if (view.navigation) {
    return [...head, form, target && h("p", { class: "nav-links" }, h("a", { class: "btn", href: routeHash({ name: "question", code, questionId: target.id }) }, "Passer la question")), links];
  }
  const skip = h("button", { type: "button", class: "btn" }, "Passer la question");
  const answerNow = h("button", { type: "button", class: "btn" }, "Répondre maintenant");
  const skipped = h("div", { class: "skipped" }, h("p", { class: "stamp" }, "Question passée"), h("p", {}, "Tu pourras y répondre plus tard : scanne de nouveau son code."), h("p", {}, answerNow));
  const answering = h("div", {}, form, h("p", { class: "nav-links" }, skip));
  skip.addEventListener("click", () => {
    answering.replaceWith(skipped);
    announce("Question passée. Tu pourras y répondre plus tard.", true);
  });
  answerNow.addEventListener("click", () => {
    skipped.replaceWith(answering);
    form.querySelector("input")!.focus();
  });
  return [...head, answering, links];
}

// Résultat dévoilé ailleurs que sur cette page : un bandeau qui reste (contrairement au
// toast) tant qu'on ne l'a pas regardé, avec le lien pour y aller.
function revealedBanner(view: PlayerView, questionId: string, code: string): Child {
  const seen = seenResults(code);
  const fresh = view.questions.filter((candidate) => candidate.id !== questionId && candidate.revealed && !seen.includes(candidate.id));
  if (fresh.length === 0) return null;
  // Tout le bandeau est le lien : une seule cible de 44 px, sur une ou deux lignes.
  if (fresh.length === 1) {
    return h("a", { class: "banner", href: routeHash({ name: "question", code, questionId: fresh[0].id }) }, h("strong", { class: "stamp stamp-small" }, "Résultat dévoilé"), h("span", {}, fr(fresh[0].text)));
  }
  return h("a", { class: "banner", href: routeHash({ name: "game", code }) }, h("strong", { class: "stamp stamp-small" }, `${fresh.length} résultats dévoilés`), h("span", {}, "Voir la liste"));
}

export function mountQuestion(root: HTMLElement, code: string, questionId: string, deps: Deps): () => void {
  return mountPlayerPage(root, {
    code,
    deps,
    title: (view) => view.questions.find((question) => question.id === questionId)?.text ?? view.title,
    banner: (view) => revealedBanner(view, questionId, code),
    key: (view) => JSON.stringify([view.started, view.me, view.questions.find((question) => question.id === questionId), nextQuestion(view, questionId)?.id, skipTarget(view, questionId)?.id, view.navigation || view.questions.some((candidate) => candidate.choice !== null)]),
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
