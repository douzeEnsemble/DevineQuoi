import type { AdminQuestion, AdminView, ClientMessage, PlayerView, QuestionInput } from "../../shared/types";

type View = PlayerView | AdminView;

// DATA-03 : le serveur est garant de la donnée. Pour chaque message qui en
// modifie une, ce qu'on doit retrouver dans la vue suivante. Le client ne
// calcule rien ici, il compare : le texte affiché reste celui du serveur.
export interface Expectation {
  // Une demande plus récente avec la même clé remplace la précédente.
  key: string;
  // Ce que dit l'alerte quand la vue ne porte pas ce qu'on a envoyé.
  label: string;
  confirmed: (view: View) => boolean;
}

const isAdmin = (view: View): view is AdminView => "players" in view;

// Le serveur remet les espaces en forme (voir clean dans worker/reducer.ts) : seule la comparaison les tolère.
const norm = (text: string): string => text.replace(/\s+/g, " ").trim();

function sameQuestion(saved: AdminQuestion, sent: QuestionInput): boolean {
  return (
    saved.text === norm(sent.text) &&
    saved.kind === sent.kind &&
    saved.answers.length === sent.answers.length &&
    saved.answers.every((answer, index) => answer === norm(sent.answers[index])) &&
    saved.correct === (sent.kind === "quiz" ? sent.correct : null) &&
    saved.shuffle === (sent.shuffle === true) &&
    saved.place === norm(sent.place ?? "")
  );
}

const admin = (key: string, label: string, confirmed: (view: AdminView) => boolean): Expectation => ({
  key,
  label,
  confirmed: (view) => isAdmin(view) && confirmed(view),
});

const questionIs = (id: string, test: (question: AdminQuestion) => boolean) => (view: AdminView) => view.questions.some((question) => question.id === id && test(question));

// `before` : la dernière vue reçue, pour les messages dont l'effet dépend de l'état de départ.
export function expectationFor(msg: ClientMessage, before: View | null): Expectation | null {
  switch (msg.type) {
    case "answer":
      return {
        key: `answer:${msg.questionId}`,
        label: "Ta réponse n'a pas été enregistrée.",
        confirmed: (view) => !isAdmin(view) && view.questions.some((question) => question.id === msg.questionId && question.choice === msg.choice),
      };
    case "setTitle":
      return admin("setTitle", "Le titre n'a pas été enregistré.", (view) => view.title === norm(msg.title));
    case "setNavigation":
      return admin("setNavigation", "Le réglage de la navigation n'a pas été enregistré.", (view) => view.navigation === msg.allowed);
    case "addQuestion":
    case "updateQuestion":
      return admin(`question:${msg.question.id}`, "La question n'a pas été enregistrée.", (view) => view.questions.some((question) => question.id === msg.question.id && sameQuestion(question, msg.question)));
    case "removeQuestion":
      return admin(`question:${msg.id}`, "La suppression de la question n'a pas été enregistrée.", (view) => !view.questions.some((question) => question.id === msg.id));
    case "moveQuestion": {
      if (before === null || !isAdmin(before)) return null;
      const from = before.questions.findIndex((question) => question.id === msg.id);
      const to = msg.direction === "up" ? from - 1 : from + 1;
      // Hors de la liste ou déjà au bout : le serveur n'a rien à changer.
      if (from === -1 || to < 0 || to >= before.questions.length) return null;
      return admin(`move:${msg.id}`, "Le déplacement de la question n'a pas été enregistré.", (view) => view.questions.findIndex((question) => question.id === msg.id) !== from);
    }
    case "start":
      return admin("start", "Le démarrage de la partie n'a pas été enregistré.", (view) => view.started);
    case "closeQuestion":
      return admin(`close:${msg.id}`, "La fermeture des réponses n'a pas été enregistrée.", questionIs(msg.id, (question) => question.closed));
    case "revealQuestion":
      return admin(`reveal:${msg.id}`, "Le dévoilement n'a pas été enregistré.", questionIs(msg.id, (question) => question.revealed));
    case "revealAll":
      return admin("revealAll", "Le dévoilement n'a pas été enregistré.", (view) => view.questions.every((question) => question.revealed));
    case "openLeaderboard":
      return admin("openLeaderboard", "L'ouverture du classement n'a pas été enregistrée.", (view) => view.leaderboardOpen);
    case "kickPlayer":
      return admin(`kick:${msg.name}`, `L'exclusion de ${msg.name} n'a pas été enregistrée.`, (view) => !view.players.some((player) => player.name === msg.name));
    case "clearAnswers":
      return admin(`clear:${msg.name}`, `L'effacement des réponses de ${msg.name} n'a pas été enregistré.`, (view) => {
        const player = view.players.find((candidate) => candidate.name === msg.name);
        // Un résultat dévoilé reste acquis : seules les questions non dévoilées sont vidées.
        return player === undefined || view.questions.every((question, index) => question.revealed || player.choices[index] === null);
      });
    case "mergePlayers":
      return admin(`merge:${msg.from}`, `La fusion de ${msg.from} n'a pas été enregistrée.`, (view) => !view.players.some((player) => player.name === msg.from));
    default:
      // join (déjà rejoué par la session) et deleteGame (la connexion se ferme).
      return null;
  }
}
