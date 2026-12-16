import type { AdminQuestion, AdminView, PlayerView } from "../../shared/types";
import { confirmButton } from "../components/confirmButton";
import { qrBlock } from "../components/qrBlock";
import { questionEditor } from "../components/questionEditor";
import { resultList } from "../components/results";
import { announce, h, replaceChildren } from "../lib/dom";
import { errorText } from "../lib/errors";
import { rememberOwned } from "../lib/games";
import { questionId } from "../lib/id";
import { routeHash, routeUrl } from "../lib/route";
import type { Deps } from "./deps";

export function isAdminView(view: PlayerView | AdminView): view is AdminView {
  return "leaderboardOpen" in view;
}

function copyButton(label: string, text: string): HTMLButtonElement {
  const button = h("button", { type: "button", class: "btn" }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      announce("Lien copié.");
    } catch {
      announce("Copie impossible : sélectionne le lien et copie-le à la main.");
    }
  });
  return button;
}

function linkBlock(label: string, url: string): HTMLElement {
  return h("details", { class: "link-block" }, h("summary", {}, label), qrBlock(url, `QR code : ${label}`), h("p", {}, h("code", {}, url)), copyButton("Copier le lien", url));
}

const KIND = { quiz: "Quiz", poll: "Sondage" };

function statusOf(question: AdminQuestion): string {
  if (question.revealed) return "Dévoilée";
  return question.closed ? "Réponses closes" : "Réponses ouvertes";
}

export function mountAdmin(root: HTMLElement, code: string, token: string, deps: Deps): () => void {
  document.title = "Organiser · DevineQuoi";
  const connection = deps.connect(code, { type: "hello", adminToken: token });
  const send = connection.send.bind(connection);
  const error = h("p", { class: "error", role: "alert" });
  const connectionNote = h("p", { class: "hint", role: "status" });
  const body = h("div", { class: "page-body" });
  const editor = questionEditor((question, editing) => send({ type: editing ? "updateQuestion" : "addQuestion", question }));
  replaceChildren(root, body, error, connectionNote);

  // Quitter la page avec une question à moitié saisie : le navigateur demande confirmation.
  const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    if (editor.isDirty()) event.preventDefault();
  };
  window.addEventListener("beforeunload", warnBeforeLeaving);

  // Le lien d'organisateur reste sous les yeux : c'est la seule clé de la partie.
  function ownerBlock(): HTMLElement {
    const url = routeUrl({ name: "admin", code, token });
    return h(
      "section",
      { class: "owner-link" },
      h("h2", {}, "Ton lien d'organisateur"),
      h("p", { class: "hint" }, "Garde cette adresse : c'est la seule clé de la partie. Qui la possède peut tout modifier."),
      h("p", {}, h("code", {}, url)),
      copyButton("Copier le lien d'organisateur", url),
    );
  }

  // Une question à moitié saisie serait perdue au démarrage : on le dit au lieu de démarrer.
  function start(): void {
    if (editor.isDirty()) {
      error.textContent = "Une question n'est pas enregistrée : enregistre-la ou annule-la avant de démarrer.";
      return;
    }
    error.textContent = "";
    send({ type: "start" });
  }

  function renderDraft(view: AdminView, owner: HTMLElement): Node[] {
    const title = h("input", { id: "title", type: "text", maxlength: "80", value: view.title, required: true });
    const titleForm = h("form", { class: "inline-form" }, h("label", { for: "title" }, "Titre de la partie"), title, h("button", { type: "submit", class: "btn" }, "Renommer"));
    titleForm.addEventListener("submit", (event) => {
      event.preventDefault();
      send({ type: "setTitle", title: title.value });
    });
    editor.setHasQuestions(view.questions.length > 0);
    return [
      h("h1", {}, view.title),
      owner,
      titleForm,
      h("p", { class: "hint" }, "Une fois la partie démarrée, les questions ne se modifient plus."),
      h("h2", {}, `Questions (${view.questions.length})`),
      h(
        "ol",
        { class: "cards" },
        ...view.questions.map((question) => {
          const edit = h("button", { type: "button", class: "btn" }, "Modifier");
          edit.addEventListener("click", () => editor.edit(question));
          const copy = h("button", { type: "button", class: "btn" }, "Copier");
          copy.addEventListener("click", () =>
            send({
              type: "addQuestion",
              question: { id: questionId(), text: question.text, kind: question.kind, answers: [...question.answers], correct: question.correct, shuffle: question.shuffle },
            }),
          );
          return h(
            "li",
            { class: "card" },
            h("p", {}, h("strong", {}, question.text), " ", h("span", { class: "badge" }, KIND[question.kind]), question.shuffle && h("span", { class: "badge" }, "Réponses mélangées")),
            h("ul", {}, ...question.answers.map((answer, index) => h("li", {}, answer, index === question.correct && " ✓ (bonne réponse)"))),
            h("div", { class: "actions" }, edit, copy, confirmButton("Supprimer", "Confirmer la suppression", () => send({ type: "removeQuestion", id: question.id }))),
          );
        }),
      ),
      editor.element,
      view.questions.length > 0
        ? confirmButton("Démarrer la partie", "Confirmer : démarrer", start, "btn primary")
        : h("p", { class: "hint" }, "Ajoute au moins une question pour pouvoir démarrer."),
      h("p", {}, h("a", { href: routeHash({ name: "print", code, token }) }, "Imprimer les QR codes")),
    ];
  }

  function renderStarted(view: AdminView, owner: HTMLElement): Node[] {
    return [
      h("h1", {}, view.title),
      owner,
      h(
        "div",
        { class: "actions" },
        confirmButton("Tout dévoiler", "Confirmer : tout dévoiler", () => send({ type: "revealAll" })),
        view.leaderboardOpen
          ? h("span", { class: "badge" }, "Classement ouvert aux joueurs")
          : confirmButton("Ouvrir le classement", "Confirmer : ouvrir", () => send({ type: "openLeaderboard" })),
        h("a", { class: "btn", href: routeHash({ name: "print", code, token }) }, "Imprimer les QR codes"),
      ),
      linkBlock("Lien et QR code de la partie", routeUrl({ name: "game", code })),
      h("h2", {}, "Questions"),
      h(
        "ol",
        { class: "cards" },
        ...view.questions.map((question) =>
          h(
            "li",
            { class: "card" },
            h("h3", {}, question.text),
            h("p", {}, h("span", { class: "badge" }, KIND[question.kind]), " ", h("span", { class: "badge" }, statusOf(question)), ` ${question.answered} réponse${question.answered > 1 ? "s" : ""}`),
            resultList(question.answers, question.counts, { correct: question.correct, mine: null }),
            h(
              "div",
              { class: "actions" },
              !question.closed && confirmButton("Clore les réponses", "Confirmer : clore", () => send({ type: "closeQuestion", id: question.id })),
              !question.revealed && confirmButton("Dévoiler", "Confirmer : dévoiler", () => send({ type: "revealQuestion", id: question.id }), "btn primary"),
            ),
            linkBlock("Lien et QR code de la question", routeUrl({ name: "question", code, questionId: question.id })),
          ),
        ),
      ),
      h("h2", {}, `Joueurs (${view.players.length})`),
      view.players.length === 0
        ? h("p", { class: "hint" }, "Personne n'a encore rejoint la partie.")
        : h(
            "ul",
            { class: "plain-list" },
            ...view.players.map((player) =>
              h("li", {}, `${player.name} · ${player.answered} réponse${player.answered > 1 ? "s" : ""} `, confirmButton("Exclure", "Confirmer l'exclusion", () => send({ type: "kickPlayer", name: player.name }))),
            ),
          ),
      h("h2", {}, "Classement"),
      view.leaderboard.length === 0
        ? h("p", { class: "hint" }, "Aucun joueur pour l'instant.")
        : h("ol", {}, ...view.leaderboard.map((entry) => h("li", {}, `${entry.name} : ${entry.points}`))),
    ];
  }

  connection.onView((view) => {
    if (!isAdminView(view)) {
      replaceChildren(body, h("h1", {}, "Lien d'organisateur invalide"), h("p", {}, "Ce lien ne donne pas la main sur la partie. Utilise celui que tu as reçu à la création."), h("a", { href: "#/" }, "Retour à l'accueil"));
      return;
    }
    rememberOwned({ code, token, title: view.title });
    document.title = `${view.title} · Organiser · DevineQuoi`;
    const owner = ownerBlock();
    replaceChildren(body, ...(view.started ? renderStarted(view, owner) : renderDraft(view, owner)));
  });
  connection.onError((code) => {
    error.textContent = errorText(code);
  });
  connection.onStatus((connected) => {
    connectionNote.textContent = connected ? "" : "Connexion perdue, nouvelle tentative…";
  });
  connection.onGone(() => {
    replaceChildren(body, h("h1", {}, "Partie introuvable"), h("p", {}, "Elle a peut-être été supprimée (les parties disparaissent 30 jours après leur dernière activité)."), h("a", { href: "#/" }, "Retour à l'accueil"));
  });
  connection.connect();
  return () => {
    window.removeEventListener("beforeunload", warnBeforeLeaving);
    connection.disconnect();
  };
}
