import type { Child } from "../lib/dom";
import type { PlayerView } from "../../shared/types";
import { playerSwitcher } from "../components/playerSwitcher";
import { profileForm } from "../components/profileForm";
import { announce, h, replaceChildren } from "../lib/dom";
import { errorText } from "../lib/errors";
import { rememberPlayed } from "../lib/games";
import { newlyRevealed, trackPlayer } from "../lib/playerSession";
import { addProfile, currentProfile } from "../lib/profiles";
import type { Profile } from "../lib/profiles";
import type { ClientMessage } from "../../shared/types";
import type { Deps } from "./deps";

export interface PlayerPageSpec {
  code: string;
  deps: Deps;
  // Contenu de la page pour une vue donnée.
  body: (view: PlayerView, context: { profile: Profile; send: (msg: ClientMessage) => void }) => Child[];
  // Tant que cette clé ne change pas, la page n'est pas reconstruite : on ne
  // doit pas effacer une réponse en cours de saisie quand un autre joueur répond.
  key: (view: PlayerView) => string;
  title: (view: PlayerView) => string;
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
    if (profile === null) {
      document.title = "Jouer · DevineQuoi";
      replaceChildren(
        root,
        h("h1", {}, "Bienvenue !"),
        h("p", {}, "Choisis un prénom ou un pseudo : il apparaîtra dans le classement."),
        profileForm("Ton prénom ou ton pseudo", "Jouer", (name) => {
          addProfile(name);
          restart();
        }),
      );
      return () => {};
    }
    return connectPlayer(root, spec, profile, restart);
  };

  stop = start();
  return () => stop();
}

function connectPlayer(root: HTMLElement, spec: PlayerPageSpec, profile: Profile, restart: () => void): () => void {
  const connection = spec.deps.connect(spec.code, { type: "hello", playerId: profile.id });
  const main = h("div", { class: "page-body" });
  const connectionNote = h("p", { class: "hint", role: "status" });
  const error = h("p", { class: "error", role: "alert" });
  const switcher = playerSwitcher(profile, restart, (name) => {
    addProfile(name);
    restart();
  });
  replaceChildren(root, main, error, connectionNote, switcher);

  let previous: PlayerView | null = null;
  let shownKey: string | null = null;

  trackPlayer(connection, profile, (view) => {
    for (const question of newlyRevealed(previous, view)) announce(`Résultat dévoilé : ${question.text}`);
    previous = view;
    rememberPlayed({ code: view.code, title: view.title });
    document.title = `${spec.title(view)} · DevineQuoi`;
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
