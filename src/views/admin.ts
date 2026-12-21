import { LIMITS } from "../../shared/types";
import type { AdminPlayer, AdminQuestion, AdminView, Outcome, PlayerView } from "../../shared/types";
import { CONFIRM_DELAY_MS, confirmButton } from "../components/confirmButton";
import { COPIED_MS, copyButton, shareButton } from "../components/linkActions";
import { qrButton } from "../components/linkDialog";
import { questionEditor } from "../components/questionEditor";
import { resultList } from "../components/results";
import { unconfirmedAlerts } from "../components/unconfirmedAlerts";
import { createGame } from "../lib/api";
import { h, replaceChildren } from "../lib/dom";
import type { Child } from "../lib/dom";
import { createErrorText, errorText } from "../lib/errors";
import { forgetOwned, rememberOwned } from "../lib/games";
import { markOwnerKeySaved, ownerKeySaved } from "../lib/memo";
import { ordinal, ranked } from "../lib/rank";
import { questionId } from "../lib/id";
import { md } from "../lib/markdown";
import { fr } from "../lib/typo";
import { routeHash, routeUrl } from "../lib/route";
import type { Deps } from "./deps";

export function isAdminView(view: PlayerView | AdminView): view is AdminView {
  return "leaderboardOpen" in view;
}

export { COPIED_MS };

function linkBody(label: string, url: string): Child[] {
  return [qrButton(url, label), h("p", {}, h("code", {}, url)), copyButton("Copier le lien", url), shareButton(label, url)];
}

function linkBlock(label: string, url: string): HTMLElement {
  return h("details", { class: "link-block" }, h("summary", {}, label), ...linkBody(label, url));
}

// Le code de la partie se dicte ou se recopie quand le QR code est perdu.
function gameCode(code: string, more = ""): HTMLElement {
  return h("p", { class: "game-code" }, "Code de la partie : ", h("strong", {}, code), more && ` · ${more}`);
}

const KIND = { quiz: "Quiz", poll: "Sondage" };

// Ce qu'on veut lire d'un coup d'œil sur une carte : la bonne réponse, ou la fin d'un sondage.
function situation(question: AdminQuestion): Child[] | null {
  if (question.correct !== null) return ["Bonne réponse : ", ...md(question.answers[question.correct])];
  return question.revealed ? ["Sondage dévoilé."] : null;
}

// Une ligne pour relire une question en préparation : la bonne réponse, ou seulement le nombre de réponses d'un sondage.
function draftSummary(question: AdminQuestion): Child[] {
  const count = `${question.answers.length} réponses`;
  return question.correct === null ? [count] : ["Bonne réponse : ", ...md(question.answers[question.correct]), ` · ${count}`];
}

// Trois états, dits en une phrase : fermer n'est pas dévoiler.
function statusOf(question: AdminQuestion): string {
  if (question.revealed) return "Dévoilée";
  return question.closed ? "Réponses fermées" : "Réponses ouvertes";
}

// Verdict d'une réponse, tel que le serveur l'a jugé (avant même le dévoilement pour l'organisateur).
const VERDICTS: Record<Outcome, string> = { won: "Juste", missed: "Faux", poll: "Sondage", none: "Pas répondu" };
const VERDICT_CLASSES: Record<Outcome, string> = { won: "badge badge-won", missed: "badge badge-missed", poll: "badge", none: "badge" };

// Le détail d'un joueur, question par question : suivre la partie en direct, puis vérifier son score.
// Le score est celui que voit le joueur : seuls les quiz dévoilés comptent.
function playerAnswers(view: AdminView, player: AdminPlayer): HTMLElement {
  const { points, total, unanswered } = player.score;
  const missing = unanswered > 0 ? `, ${unanswered} sans réponse` : "";
  return h(
    "details",
    { class: "more player-detail" },
    h("summary", {}, `Réponses de ${player.name}`),
    h("p", { class: "hint" }, total === 0 ? "Aucun quiz dévoilé : pas encore de point." : `Score : ${points} sur ${total} quiz dévoilé${total > 1 ? "s" : ""}${missing}.`),
    h(
      "ol",
      { class: "player-answers" },
      ...view.questions.map((question, index) => {
        const choice = player.choices[index];
        const outcome = player.outcomes[index];
        return h(
          "li",
          {},
          h("span", {}, fr(`Question ${index + 1} · `), ...md(question.text)),
          h("span", { class: "player-answer" }, ...(choice === null ? [] : md(question.answers[choice]))),
          h("span", { class: "states" }, h("span", { class: VERDICT_CLASSES[outcome] }, VERDICTS[outcome]), !question.revealed && h("span", { class: "badge" }, "Pas dévoilée")),
        );
      }),
    ),
  );
}

export function mountAdmin(root: HTMLElement, code: string, token: string, deps: Deps): () => void {
  document.title = "Organiser · DevineQuoi";
  const connection = deps.connect(code, { type: "hello", adminToken: token });
  const send = connection.send.bind(connection);
  const error = h("p", { class: "error", role: "alert" });
  const connectionNote = h("p", { class: "hint", role: "status" });
  const body = h("div", { class: "page-body" });
  // Après une correction, on ramène le regard à la carte : l'éditeur est en haut de la liste, la carte peut être loin.
  let scrollTarget: string | null = null;
  const scrollToCard = (id: string | null) => body.querySelector(`[data-question="${id}"]`)?.scrollIntoView({ block: "center" });
  const editor = questionEditor(
    (question, editing) => send({ type: editing ? "updateQuestion" : "addQuestion", question }),
    (id, saved) => {
      scrollToCard(id);
      if (saved) scrollTarget = id;
    },
  );
  // Monter / Descendre reconstruit la liste : le focus revient sur le même geste, sinon le clavier repart du début.
  let refocus: { id: string; direction: "up" | "down" } | null = null;
  // Posé par « Supprimer la partie » : la fermeture qui suit est voulue, la page le dit.
  let deleted = false;
  replaceChildren(root, body, error, unconfirmedAlerts(connection), connectionNote);

  // Quitter la page avec une question à moitié saisie : le navigateur demande confirmation.
  const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    if (editor.isDirty()) event.preventDefault();
  };
  window.addEventListener("beforeunload", warnBeforeLeaving);

  // Le lien d'organisateur : la seule clé de la partie, ouvert tant qu'on ne l'a pas mis de côté.
  function ownerBlock(fresh: boolean): HTMLElement {
    const url = routeUrl({ name: "admin", code, token });
    const body = [
      h("p", { class: "hint" }, "Seule clé de la partie : perdue, tu perds la main. Envoie-la-toi (mail, notes)."),
      h("p", {}, h("code", {}, url)),
      h(
        "div",
        { class: "actions" },
        copyButton("Copier le lien d'organisateur", url, () => markOwnerKeySaved(code)),
        shareButton("Lien d'organisateur DevineQuoi", url, () => markOwnerKeySaved(code)),
      ),
    ];
    // Ouvert à la première arrivée, sur une partie encore vide : c'est la seule clé, on ne passe pas à côté.
    // Dès qu'on l'a copié, partagé ou replié, ou qu'une question existe, il se replie et laisse la place au travail.
    const details = h("details", { class: "owner-link", open: fresh && !ownerKeySaved(code) }, h("summary", {}, "Ton lien d'organisateur (la seule clé de la partie)"), ...body);
    details.addEventListener("toggle", () => {
      if (!details.open) markOwnerKeySaved(code);
    });
    return details;
  }

  // Une question à moitié saisie serait perdue au démarrage : on le dit au lieu de démarrer.
  const startError = h("p", { class: "error", role: "alert" });
  function start(): void {
    if (editor.isDirty()) {
      startError.textContent = "Une question n'est pas enregistrée : enregistre-la ou annule-la avant de démarrer.";
      return;
    }
    startError.textContent = "";
    error.textContent = "";
    send({ type: "start" });
  }

  // Réglage de la partie, modifiable à tout moment : les joueurs passent-ils d'une question à l'autre ?
  function navigationOption(view: AdminView): HTMLElement {
    const box = h("input", { id: "navigation", type: "checkbox", checked: view.navigation });
    box.addEventListener("change", () => send({ type: "setNavigation", allowed: box.checked }));
    return h(
      "div",
      {},
      h("label", { class: "check", for: "navigation" }, box, h("span", {}, "Les joueurs peuvent passer d'une question à l'autre")),
      h("p", { class: "hint" }, "Décoché, la page d'une question n'affiche ni « Question suivante » ni la liste des questions : on ne trouve la suite qu'en scannant l'objet."),
    );
  }

  // Geste définitif, à part des réglages : efface la partie, ses questions et toutes les réponses.
  function deletePanel(): HTMLElement {
    return h(
      "section",
      { class: "panel" },
      h("h2", {}, "Supprimer"),
      h("p", { class: "hint" }, "Efface la partie, ses questions et les réponses de tous les joueurs. Les QR codes déjà imprimés ne mènent plus nulle part. Cela ne se défait pas."),
      h("p", { class: "actions" }, confirmButton("Supprimer la partie", "Confirmer : supprimer la partie", () => {
        deleted = true;
        send({ type: "deleteGame" });
      })),
    );
  }

  // Une nouvelle partie qui reprend les questions, les réponses et la navigation de celle-ci : ni joueurs, ni résultats.
  // Chaque question reçoit un nouvel identifiant, donc de nouveaux QR codes : les cartes imprimées de l'ancienne partie ne s'y mêlent pas.
  function duplicatePanel(view: AdminView): HTMLElement {
    const failure = h("p", { class: "error", role: "alert" });
    const button = h("button", { type: "button", class: "btn" }, "Dupliquer cette partie");
    button.addEventListener("click", async () => {
      failure.textContent = "";
      button.disabled = true;
      const suffix = " (copie)";
      const title = view.title.slice(0, LIMITS.title - suffix.length).trimEnd() + suffix;
      const questions = view.questions.map(({ text, kind, answers, correct, shuffle, place }) => ({ id: questionId(), text, kind, answers: [...answers], correct, shuffle, place }));
      const result = await createGame(title, { questions, navigation: view.navigation });
      button.disabled = false;
      if (!result.ok) {
        failure.textContent = createErrorText(result.error);
        return;
      }
      rememberOwned({ code: result.game.code, token: result.game.adminToken, title });
      deps.navigate(routeHash({ name: "admin", code: result.game.code, token: result.game.adminToken }));
    });
    return h(
      "section",
      { class: "panel" },
      h("h2", {}, "Dupliquer"),
      h("p", { class: "hint" }, "Crée une nouvelle partie avec les mêmes questions et réponses, sans joueurs ni résultats. Celle-ci reste telle quelle."),
      button,
      failure,
    );
  }

  // Dupliquer et supprimer servent rarement, et supprimer ne se défait pas : repliés, on ne tombe pas dessus par hasard.
  function rareActions(view: AdminView): HTMLElement {
    return h("details", { class: "more-actions" }, h("summary", {}, "Dupliquer ou supprimer la partie"), duplicatePanel(view), deletePanel());
  }

  function renderDraft(view: AdminView, owner: HTMLElement): Child[] {
    const title = h("input", { id: "title", type: "text", maxlength: "80", value: view.title, required: true });
    const titleForm = h("form", { class: "inline-form" }, h("label", { for: "title" }, "Titre de la partie"), title, h("button", { type: "submit", class: "btn" }, "Renommer"));
    titleForm.addEventListener("submit", (event) => {
      event.preventDefault();
      send({ type: "setTitle", title: title.value });
    });
    editor.setHasQuestions(view.questions.length > 0);
    editor.setStarted(false);
    const hasQuestions = view.questions.length > 0;
    const list = h(
      "section",
      {},
      h("h2", {}, `Questions (${view.questions.length})`),
      h(
        "ol",
        { class: "cards" },
        ...view.questions.map((question, index) => {
          const edit = h("button", { type: "button", class: "btn" }, "Modifier");
          edit.addEventListener("click", () => editor.edit(question, index + 1));
          const copy = h("button", { type: "button", class: "btn" }, "Copier");
          copy.addEventListener("click", () =>
            send({
              type: "addQuestion",
              question: { id: questionId(), text: question.text, kind: question.kind, answers: [...question.answers], correct: question.correct, shuffle: question.shuffle, place: question.place },
            }),
          );
          const move = (label: string, direction: "up" | "down", disabled: boolean) => {
            const button = h("button", { type: "button", class: "btn", "aria-label": `${label} la question ${index + 1}`, "data-move": direction, disabled }, label);
            button.addEventListener("click", () => {
              refocus = { id: question.id, direction };
              send({ type: "moveQuestion", id: question.id, direction });
            });
            return button;
          };
          return h(
            "li",
            { class: "card", "data-question": question.id },
            h("h3", {}, fr(`Question ${index + 1} · `), ...md(question.text)),
            h("p", {}, h("span", { class: "badge" }, KIND[question.kind]), question.shuffle && " ", question.shuffle && h("span", { class: "badge" }, "Réponses mélangées")),
            question.place && h("p", { class: "hint" }, `Objet : ${question.place}`),
            // Une ligne suffit pour relire la question ; toutes les réponses sont sous « Modifier ».
            h("p", { class: "hint" }, ...draftSummary(question)),
            h(
              "div",
              { class: "actions" },
              edit,
              h("span", { class: "move", role: "group", "aria-label": `Ordre de la question ${index + 1}` }, move("Monter", "up", index === 0), move("Descendre", "down", index === view.questions.length - 1)),
              // Copier et Supprimer servent moins : repliés, pour que la carte garde deux gestes visibles.
              h("details", { class: "more" }, h("summary", {}, "Plus d'actions"), h("div", { class: "actions" }, copy, confirmButton("Supprimer", "Confirmer : supprimer", () => send({ type: "removeQuestion", id: question.id })))),
            ),
          );
        }),
      ),
    );
    return [
      h("h1", {}, view.title),
      gameCode(code),
      owner,
      // Une seule ligne, qui dit où l'on en est : le formulaire reste près du haut de la page.
      h(
        "p",
        { class: "steps" },
        ...["Questions", "Imprimer", "Démarrer", "Dévoiler"].map((step, index) => {
          // Fait, en cours ou à venir : sans questions, la première est en cours ; avec, l'impression puis le démarrage.
          const current = hasQuestions ? index === 1 : index === 0;
          return h("span", { class: current ? "is-current" : index === 0 && hasQuestions ? "is-done" : "" }, h("b", {}, String(index + 1)), ` ${step}`);
        }),
      ),
      h("p", { class: "hint" }, "Ajoute toutes tes questions avant de démarrer : après, on n'en ajoute plus, et une question ne se corrige que tant que personne n'a répondu."),
      hasQuestions && list,
      h("section", { class: "panel" }, editor.element),
      !hasQuestions && h("p", { class: "hint" }, "Ajoute au moins une question pour pouvoir démarrer."),
      h(
        "section",
        { class: "panel" },
        h("h2", {}, "Réglages"),
        navigationOption(view),
        // Dans l'ordre de la soirée : on imprime, puis on démarre.
        h("p", { class: "actions" }, h("a", { class: "btn", href: routeHash({ name: "print", code, token }) }, "Imprimer les QR codes")),
        h("details", { class: "link-block" }, h("summary", {}, "Renommer la partie"), titleForm),
      ),
      rareActions(view),
      // En bas de la page, à la suite du reste : flottante, la barre recouvrait le formulaire sur mobile., même formulaire ouvert : « Démarrer » ne se défait pas, il est seul dans sa barre.
      hasQuestions && h("div", { class: "next-bar draft-bar" }, h("p", { class: "next-info" }, "Démarrer fige la liste : plus de nouvelle question ensuite."), confirmButton("Démarrer la partie", "Confirmer : démarrer", start, "btn primary"), startError),
    ];
  }

  // Les cartes de la soirée. L'unique bouton plein est la barre du bas, qui dévoile la prochaine question.
  function questionCards(view: AdminView): HTMLElement {
    const nextIndex = view.questions.findIndex((question) => !question.revealed);
    return h(
      "ol",
      { class: "cards" },
      ...view.questions.map((question, index) => {
        // Corriger une coquille : possible tant que personne n'a répondu et que rien n'est dévoilé.
        const fix = h("button", { type: "button", class: "btn" }, "Corriger");
        fix.addEventListener("click", () => editor.edit(question, index + 1));
        // Le repli n'existe que s'il contient quelque chose.
        const gestures = question.revealed ? [] : [question.answered === 0, !question.closed, index !== nextIndex].filter(Boolean);
        return h(
          "li",
          { class: index === nextIndex ? "card is-next" : "card", "data-question": question.id },
          h("h3", {}, fr(`Question ${index + 1} · `), ...md(question.text)),
          h(
            "p",
            {},
            h("span", { class: "badge" }, KIND[question.kind]),
            " ",
            h("span", { class: `badge state-${question.revealed ? "revealed" : question.closed ? "closed" : "open"}` }, statusOf(question)),
            index === nextIndex && " ",
            index === nextIndex && h("span", { class: "badge" }, "Prochaine à dévoiler"),
            view.players.length > 0 && ` ${question.answered}/${view.players.length} réponses`,
          ),
          question.place && h("p", { class: "hint" }, `Objet : ${question.place}`),
          // La ligne de situation est toujours là : la bonne réponse se lit sans rien ouvrir.
          situation(question) && h("p", { class: "hint" }, ...situation(question)!),
          // Un seul repli par carte : les gestes rares (corriger, fermer, dévoiler dans le désordre), la répartition et le QR code.
          h(
            "details",
            { class: "more link-block" },
            h("summary", {}, gestures.length > 0 ? "Actions, résultats et QR code" : "Résultats et QR code"),
            gestures.length > 0 &&
              h(
                "div",
                { class: "actions" },
                question.answered === 0 && fix,
                !question.closed && confirmButton("Fermer les réponses", "Confirmer : fermer", () => send({ type: "closeQuestion", id: question.id }), "btn"),
                // Dévoiler dans le désordre : la prochaine se dévoile par la barre du bas.
                index !== nextIndex && confirmButton("Dévoiler", "Confirmer : dévoiler", () => send({ type: "revealQuestion", id: question.id }), "btn", `la question ${index + 1}`),
              ),
            resultList(question.answers, question.counts, { correct: question.correct, mine: null }),
            ...linkBody("Lien et QR code de la question", routeUrl({ name: "question", code, questionId: question.id })),
          ),
        );
      }),
    );
  }

  // À portée de pouce pendant toute la soirée : le geste central, sans chercher la carte dans la page.
  function nextBar(view: AdminView): Node[] {
    const index = view.questions.findIndex((question) => !question.revealed);
    if (index === -1) return [];
    const question = view.questions[index];
    const info = view.players.length === 0 ? "Aucun joueur pour l'instant." : `${question.answered} joueur${question.answered > 1 ? "s" : ""} sur ${view.players.length} ${question.answered > 1 ? "ont" : "a"} répondu.`;
    const effect = "Dévoiler montre le résultat aux joueurs et ferme les réponses.";
    return [h("div", { class: "next-bar" }, h("p", { class: "next-info" }, `${info} ${effect}`), confirmButton(`Dévoiler la question ${index + 1}`, `Confirmer : question ${index + 1}`, () => send({ type: "revealQuestion", id: question.id }), "btn primary"))];
  }

  // « Léa 2 » est probablement « Léa » revenue par un navigateur temporaire : ces pseudos-là passent en tête des fusions proposées.
  const baseName = (name: string) => name.replace(/ \d+$/, "");
  function mergeChoices(view: AdminView, player: AdminView["players"][number]): HTMLElement | false {
    const others = view.players.filter((other) => other.name !== player.name);
    if (others.length === 0) return false;
    const likely = (other: { name: string }) => baseName(other.name).localeCompare(baseName(player.name), undefined, { sensitivity: "accent" }) === 0;
    const ordered = [...others.filter(likely), ...others.filter((other) => !likely(other))];
    return h(
      "details",
      { class: "more" },
      h("summary", {}, `Fusionner ${player.name} avec…`),
      h("p", { class: "hint" }, `Ses réponses passent au joueur choisi (qui garde les siennes en cas de doublon) et « ${player.name} » disparaît de la liste.`),
      h("div", { class: "actions" }, ...ordered.map((other) => confirmButton(`Dans ${other.name}`, "Confirmer : fusionner", () => send({ type: "mergePlayers", from: player.name, into: other.name }), "btn", `${player.name} dans ${other.name}`))),
    );
  }

  // Onglet « Joueurs » : la salle et le classement.
  function playersPanel(view: AdminView): Child[] {
    const allRevealed = view.questions.every((question) => question.revealed);
    return [
      h(
        "section",
        { class: "panel" },
        h("h2", {}, `Joueurs (${view.players.length})`),
        view.players.length > 0 && !allRevealed && h("p", { class: "hint" }, "« Effacer ses réponses » retire ses réponses aux questions encore cachées : il peut répondre de nouveau à celles qui sont ouvertes."),
        view.players.length === 0
          ? h("p", { class: "hint" }, "Personne n'a encore rejoint la partie.")
          : h(
              "ul",
              { class: "plain-list players" },
              ...view.players.map((player) =>
                h(
                  "li",
                  {},
                  h("span", {}, `${player.name} · ${player.answered} réponse${player.answered > 1 ? "s" : ""}`),
                  h(
                    "span",
                    { class: "actions" },
                    player.answered > 0 && !allRevealed && confirmButton("Effacer ses réponses", "Confirmer : effacer", () => send({ type: "clearAnswers", name: player.name }), "btn", `pour ${player.name}`),
                    confirmButton("Exclure", "Confirmer : exclure", () => send({ type: "kickPlayer", name: player.name }), "btn", player.name),
                  ),
                  playerAnswers(view, player),
                  mergeChoices(view, player),
                ),
              ),
            ),
      ),
      h(
        "section",
        { class: "panel" },
        h("h2", {}, "Classement"),
        h("p", { class: "hint" }, "Un point par bonne réponse à un quiz dévoilé ; les sondages ne comptent pas. Seuls les joueurs qui ont répondu y figurent."),
        !view.questions.some((question) => question.revealed && question.kind === "quiz")
          ? h("p", { class: "hint" }, "Les points arrivent avec le premier quiz dévoilé.")
          : view.leaderboard.length === 0
          ? h("p", { class: "hint" }, "Aucun joueur pour l'instant.")
          : h("ul", { class: "plain-list ranking" }, ...ranked(view.leaderboard).map((row) => h("li", {}, `${ordinal(row)} · ${row.entry.name} : ${row.entry.points}`))),
        // Irréversible : on le dit, et il disparaît une fois fait.
        view.leaderboardOpen
          ? h("p", {}, h("span", { class: "badge" }, "Classement ouvert aux joueurs"))
          : h("div", { class: "actions" }, confirmButton("Ouvrir le classement", "Confirmer : ouvrir", () => send({ type: "openLeaderboard" })), h("span", { class: "hint" }, "Ne se défait pas.")),
      ),
    ];
  }

  // Onglet « Réglages » : ce qui sert avant et après la soirée, pas pendant.
  function settingsPanel(view: AdminView, owner: HTMLElement): Child[] {
    return [
      h("section", { class: "panel" }, h("h2", {}, "Partager"), linkBlock("Inviter des joueurs (lien et QR code)", routeUrl({ name: "game", code })), h("p", { class: "actions" }, h("a", { class: "btn", href: routeHash({ name: "print", code, token }) }, "Imprimer les QR codes"))),
      h("section", { class: "panel" }, h("h2", {}, "Déroulement"), navigationOption(view)),
      h("section", { class: "panel" }, h("h2", {}, "Accès organisateur"), owner),
      rareActions(view),
    ];
  }

  // Les trois onglets. Changer d'onglet ne reconstruit rien : seul l'affichage change, rien de ce qui est ouvert ou armé n'est perdu.
  const TABS = [
    { id: "questions", label: "Questions" },
    { id: "players", label: "Joueurs" },
    { id: "settings", label: "Réglages" },
  ] as const;
  let tab: (typeof TABS)[number]["id"] = "questions";

  function renderStarted(view: AdminView, owner: HTMLElement): Node[] {
    editor.setStarted(true);
    const revealed = view.questions.filter((question) => question.revealed).length;
    const panels = [
      h("div", { id: "tab-questions" }, editor.element, questionCards(view), !view.questions.every((question) => question.revealed) && h("div", { class: "actions" }, confirmButton("Tout dévoiler", "Confirmer : tout dévoiler", () => send({ type: "revealAll" }))), ...nextBar(view)),
      h("div", { id: "tab-players" }, ...playersPanel(view)),
      h("div", { id: "tab-settings" }, ...settingsPanel(view, owner)),
    ];
    const buttons = TABS.map(({ id, label }) => h("button", { type: "button", "aria-controls": `tab-${id}` }, label));
    const select = (selected: (typeof TABS)[number]["id"]) => {
      tab = selected;
      TABS.forEach(({ id }, index) => {
        panels[index].hidden = id !== selected;
        buttons[index].setAttribute("aria-current", String(id === selected));
      });
    };
    buttons.forEach((button, index) => button.addEventListener("click", () => select(TABS[index].id)));
    select(tab);
    return [
      h("h1", {}, view.title),
      gameCode(code, view.players.length === 0 ? "aucun joueur" : `${view.players.length} joueur${view.players.length > 1 ? "s" : ""}`),
      h("p", { class: "progress" }, h("label", { for: "revealed" }, `Dévoilées : ${revealed} sur ${view.questions.length}`), h("progress", { id: "revealed", max: String(view.questions.length), value: String(revealed) })),
      ...panels,
      h("nav", { class: "tabs", "aria-label": "Sections" }, ...buttons),
    ];
  }

  // Une vue qui arrive pendant qu'un bouton est armé (« Confirmer : … ») ne doit pas le remettre
  // à zéro : on la garde et on l'affiche dès que l'armement tombe, au plus tard à l'expiration.
  let held: PlayerView | AdminView | null = null;
  let heldTimer: ReturnType<typeof setTimeout> | undefined;
  connection.onView((view) => {
    clearTimeout(heldTimer);
    if (body.querySelector(".is-armed")) {
      held = view;
      heldTimer = setTimeout(() => show(held!), CONFIRM_DELAY_MS + 100);
      return;
    }
    show(view);
  });

  function show(view: PlayerView | AdminView): void {
    held = null;
    if (!isAdminView(view)) {
      replaceChildren(body, h("h1", {}, "Lien d'organisateur invalide"), h("p", {}, "Ce lien ne donne pas la main sur la partie. Utilise celui que tu as reçu à la création."), h("a", { href: "#/" }, "Retour à l'accueil"));
      return;
    }
    rememberOwned({ code, token, title: view.title });
    document.title = `${view.title} · Organiser · DevineQuoi`;
    // Les blocs dépliés par l'organisateur le restent (le lien d'organisateur a sa propre règle).
    const opened = Array.from(body.querySelectorAll<HTMLDetailsElement>("details:not(.owner-link)")).map((details) => details.open);
    replaceChildren(body, ...(view.started ? renderStarted(view, ownerBlock(false)) : renderDraft(view, ownerBlock(view.questions.length === 0))));
    const now = Array.from(body.querySelectorAll<HTMLDetailsElement>("details:not(.owner-link)"));
    if (now.length === opened.length) now.forEach((details, index) => (details.open = opened[index]));
    if (refocus !== null) {
      const buttons = Array.from(body.querySelectorAll<HTMLButtonElement>(`[data-question="${refocus.id}"] [data-move]`));
      (buttons.find((button) => button.dataset.move === refocus!.direction && !button.disabled) ?? buttons.find((button) => !button.disabled))?.focus();
      refocus = null;
    }
    scrollToCard(scrollTarget);
    scrollTarget = null;
  }
  connection.onError((code) => {
    error.textContent = errorText(code);
  });
  connection.onStatus((connected) => {
    connectionNote.textContent = connected ? "" : "Connexion perdue, nouvelle tentative…";
  });
  connection.onGone(() => {
    if (deleted) {
      forgetOwned(code);
      replaceChildren(body, h("h1", {}, "Partie supprimée"), h("p", {}, "La partie, ses questions et les réponses sont effacées."), h("a", { href: "#/" }, "Retour à l'accueil"));
      return;
    }
    replaceChildren(body, h("h1", {}, "Partie introuvable"), h("p", {}, "Elle a peut-être été supprimée (les parties disparaissent 30 jours après leur dernière activité)."), h("a", { href: "#/" }, "Retour à l'accueil"));
  });
  connection.connect();
  return () => {
    clearTimeout(heldTimer);
    window.removeEventListener("beforeunload", warnBeforeLeaving);
    connection.disconnect();
  };
}
