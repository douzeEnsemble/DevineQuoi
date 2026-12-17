import type { AdminView, ClientMessage, PlayerView } from "../../shared/types";
import type { Profile } from "./profiles";

export interface ViewSource {
  onView(listener: (view: PlayerView | AdminView) => void): void;
  send(msg: ClientMessage): void;
}

// Inscrit le joueur dès que la partie a démarré et qu'il n'y figure pas. Un
// seul envoi par « absence » : un refus (partie pleine, joueur exclu) revient
// par onError sans que la demande soit répétée en boucle.
export function trackPlayer(source: ViewSource, profile: Profile, onView: (view: PlayerView) => void): void {
  let joining = false;
  source.onView((raw) => {
    const view = raw as PlayerView;
    if (view.me !== null) joining = false;
    else if (view.started && !joining) {
      joining = true;
      source.send({ type: "join", playerId: profile.id, name: profile.name });
    }
    onView(view);
  });
}

// Les questions dont l'organisateur a effacé ma réponse depuis la vue précédente : à dire, sinon le formulaire revient sans explication.
export function reopened(previous: PlayerView | null, view: PlayerView): PlayerView["questions"] {
  if (previous === null) return [];
  const answered = new Set(previous.questions.filter((question) => question.choice !== null).map((question) => question.id));
  return view.questions.filter((question) => question.choice === null && answered.has(question.id));
}

// Les questions dévoilées depuis la vue précédente : annoncées à l'écran.
export function newlyRevealed(previous: PlayerView | null, view: PlayerView): PlayerView["questions"] {
  if (previous === null) return [];
  const before = new Set(previous.questions.filter((question) => question.revealed).map((question) => question.id));
  return view.questions.filter((question) => question.revealed && !before.has(question.id));
}
