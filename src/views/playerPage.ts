import type { Child } from "../lib/dom";
import type { PlayerView } from "../../shared/types";
import { playerSwitcher } from "../components/playerSwitcher";
import { profileForm } from "../components/profileForm";
import { unconfirmedAlerts } from "../components/unconfirmedAlerts";
import { announce, h, replaceChildren } from "../lib/dom";
import { errorText } from "../lib/errors";
import { rememberPlayed } from "../lib/games";
import { newlyRevealed, reopened, trackPlayer } from "../lib/playerSession";
import { addProfile, currentProfile } from "../lib/profiles";
import type { Profile } from "../lib/profiles";
import type { ClientMessage } from "../../shared/types";
import type { Deps } from "./deps";
import { plain } from "../lib/markdown";

export interface PlayerPageSpec {
  code: string;
  deps: Deps;
  // Contenu de la page pour une vue donnée.
  body: (view: PlayerView, context: { profile: Profile; send: (msg: ClientMessage) => void }) => Child[];
  // Tant que cette clé ne change pas, la page n'est pas reconstruite : on ne
  // doit pas effacer une réponse en cours de saisie quand un autre joueur répond.
  key: (view: PlayerView) => string;
  title: (view: PlayerView) => string;
  // Bandeau mis à jour à chaque vue, hors de la reconstruction gardée par `key` :
  // il peut apparaître sans effacer ce qu'on est en train de saisir.
  banner?: (view: PlayerView) => Child;
}

// Socle des pages joueur : choix du profil, connexion, inscription à la partie,
// annonces de dévoilement, erreurs, perte de connexion, partie introuvable.
export function mountPlayerPage(root: HTMLElement, spec: PlayerPageSpec): () => void {
  let stop: () => void;
  const restart = () => {
    stop();
    stop = start();
  };

  const start = (): (() => void) => {
    const profile = currentProfile();
    if (profile === null) return welcome(root, spec, restart);
    return connectPlayer(root, spec, profile, restart);
  };

  stop = start();
  return () => stop();
}

// Avant le pseudo : un coup d'œil sur la partie (spectateur, sans rien inscrire) pour dire laquelle
// on rejoint, et prévenir tout de suite si le code ne mène nulle part.
function welcome(root: HTMLElement, spec: PlayerPageSpec, restart: () => void): () => void {
  document.title = "Jouer · DevineQuoi";
  const where = h("p", { class: "hint" }, `Tu rejoins la partie ${spec.code}.`);
  replaceChildren(
    root,
    h("h1", {}, "Bienvenue !"),
    where,
    h("p", {}, "Choisis un prénom ou un pseudo : tous les joueurs le verront, et il apparaîtra dans le classement."),
    h("p", { class: "hint" }, "Ensuite, tu réponds à chaque question en scannant son objet ; l'organisateur dévoile les résultats plus tard. Si on te redemande ton pseudo à un autre scan, remets le même (majuscules ou minuscules, peu importe)."),
    profileForm("Ton prénom ou ton pseudo", "Jouer", (name) => {
      addProfile(name);
      restart();
    }),
  );
  const peek = spec.deps.connect(spec.code, { type: "hello" });
  peek.onView((view) => {
    where.textContent = `Tu rejoins « ${view.title} » (partie ${spec.code}).`;
  });
  peek.onGone(() => {
    document.title = "Partie introuvable · DevineQuoi";
    replaceChildren(root, h("h1", {}, "Partie introuvable"), h("p", {}, "Vérifie le code ou rescanne le QR code."), h("a", { href: "#/" }, "Retour à l'accueil"));
  });
  peek.connect();
  return () => peek.disconnect();
}

function connectPlayer(root: HTMLElement, spec: PlayerPageSpec, profile: Profile, restart: () => void): () => void {
  const connection = spec.deps.connect(spec.code, { type: "hello", playerId: profile.id });
  const banner = h("div", { class: "banner-slot" });
  const main = h("div", { class: "page-body" });
  const connectionNote = h("p", { class: "hint", role: "status" });
  const error = h("p", { class: "error", role: "alert" });
  // L'organisateur a effacé une réponse : l'avis reste en haut de la page jusqu'à ce qu'on ait répondu de nouveau.
  const notice = h("p", { class: "warning", role: "status" });
  const reopenedIds = new Set<string>();
  const switcher = playerSwitcher(profile, restart, (name) => {
    addProfile(name);
    restart();
  });
  // Le bandeau est sous la page, collé au bas de l'écran : il ne déplace jamais ce qu'on est en train de lire ou de viser.
  replaceChildren(root, notice, main, banner, error, unconfirmedAlerts(connection), connectionNote, switcher);

  let previous: PlayerView | null = null;
  let shownKey: string | null = null;

  trackPlayer(connection, profile, (view) => {
    for (const question of newlyRevealed(previous, view)) announce(`Résultat dévoilé : ${plain(question.text)}`, spec.banner !== undefined);
    for (const question of reopened(previous, view)) reopenedIds.add(question.id);
    const waiting = view.questions.filter((question) => reopenedIds.has(question.id) && question.choice === null && !question.closed);
    notice.textContent = waiting.length === 0 ? "" : `L'organisateur a rouvert ta réponse : réponds de nouveau à ${waiting.map((question) => `« ${plain(question.text)} »`).join(", ")}.`;
    previous = view;
    rememberPlayed({ code: view.code, title: view.title });
    document.title = `${spec.title(view)} · DevineQuoi`;
    replaceChildren(banner, spec.banner?.(view));
    const key = spec.key(view);
    if (key === shownKey) return;
    shownKey = key;
    replaceChildren(main, ...spec.body(view, { profile, send: (msg) => connection.send(msg) }));
  });
  connection.onError((code) => {
    error.textContent = errorText(code);
  });
  connection.onStatus((connected) => {
    connectionNote.textContent = connected ? "" : "Connexion perdue, nouvelle tentative…";
  });
  connection.onGone(() => {
    document.title = "Partie introuvable · DevineQuoi";
    replaceChildren(main, h("h1", {}, "Partie introuvable"), h("p", {}, "Vérifie le code ou rescanne le QR code."), h("a", { href: "#/" }, "Retour à l'accueil"));
  });
  connection.connect();
  return () => connection.disconnect();
}
