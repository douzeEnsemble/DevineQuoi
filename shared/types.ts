// Limites appliquées des deux côtés (client : saisie ; worker : validation).
export const LIMITS = {
  title: 80,
  question: 200,
  answer: 80,
  place: 60,
  player: 24,
  questions: 50,
  minAnswers: 2,
  maxAnswers: 8,
  players: 60,
} as const;

// Sous ce nombre de réponses, « x % comme toi » n'est pas affiché.
export const MIN_ANSWERS_FOR_PERCENT = 2;

export type QuestionKind = "quiz" | "poll";

// Un quiz a une bonne réponse (`correct`, indice), un sondage n'en a pas (null).
export interface Question {
  id: string;
  text: string;
  kind: QuestionKind;
  answers: string[];
  correct: number | null;
  // Chaque joueur voit les réponses dans un ordre qui lui est propre (le
  // serveur garde l'ordre de l'organisateur : les indices ne changent pas).
  shuffle: boolean;
  // Où est l'objet (facultatif, "" si non renseigné) : pour l'organisateur et la planche
  // imprimée, jamais montré aux joueurs.
  place: string;
  closed: boolean;
  revealed: boolean;
}

// `place` est facultatif : un client resté sur l'ancienne version ne l'envoie pas.
export type QuestionInput = Pick<Question, "id" | "text" | "kind" | "answers" | "correct" | "shuffle"> & { place?: string };

// `id` est le secret du joueur (jamais envoyé aux autres) ; `name` est public.
export interface Player {
  id: string;
  name: string;
}

export interface Answer {
  questionId: string;
  playerId: string;
  choice: number;
}

// État complet, côté serveur uniquement : il contient les secrets et les
// réponses de tous. Les clients ne reçoivent que PlayerView ou AdminView.
export interface GameState {
  code: string;
  title: string;
  started: boolean;
  questions: Question[];
  players: Player[];
  answers: Answer[];
  banned: string[];
  // Appareils d'un joueur fusionné dans un autre : ancien playerId → playerId du joueur conservé. Absent : aucune fusion.
  aliases?: Record<string, string>;
  leaderboardOpen: boolean;
  // Les joueurs peuvent-ils passer d'une question à l'autre ? Absent d'une partie créée avant ce réglage : oui.
  navigation?: boolean;
}

// Code de fermeture d'une connexion dont la partie n'existe plus (supprimée ou arrivée au bout de sa rétention) : le client ne se reconnecte pas.
export const GAME_GONE_CLOSE_CODE = 4004;

export type ClientMessage =
  | { type: "setTitle"; title: string }
  | { type: "setNavigation"; allowed: boolean }
  | { type: "addQuestion"; question: QuestionInput }
  | { type: "updateQuestion"; question: QuestionInput }
  | { type: "removeQuestion"; id: string }
  | { type: "moveQuestion"; id: string; direction: "up" | "down" }
  | { type: "start" }
  | { type: "closeQuestion"; id: string }
  | { type: "revealQuestion"; id: string }
  | { type: "revealAll" }
  | { type: "openLeaderboard" }
  | { type: "kickPlayer"; name: string }
  | { type: "clearAnswers"; name: string }
  // Deux pseudos pour une même personne (navigateur temporaire, nouveau scan) : `from` rejoint `into`.
  | { type: "mergePlayers"; from: string; into: string }
  | { type: "deleteGame" }
  | { type: "join"; playerId: string; name: string }
  | { type: "answer"; playerId: string; questionId: string; choice: number };

// Premier message d'une connexion : dit qui parle. Le jeton d'organisateur est
// vérifié par le serveur ; `playerId` est le secret du joueur (voir Player).
export interface HelloMessage {
  type: "hello";
  playerId?: string;
  adminToken?: string;
}

export type ErrorCode =
  | "forbidden"
  | "invalid"
  | "started"
  | "not_started"
  | "no_questions"
  | "too_many_questions"
  | "duplicate_question"
  | "unknown_question"
  | "unknown_player"
  | "banned"
  | "full"
  | "closed";

// Score sur les quiz dévoilés : points = verdicts « won », unanswered = verdicts « none ».
export interface Score {
  points: number;
  total: number;
  unanswered: number;
}

export interface LeaderboardEntry {
  name: string;
  points: number;
}

// Verdict d'une réponse, décidé par le serveur seul : le score en découle, les pages ne font que l'afficher.
// won / missed : quiz réussi ou raté ; poll : réponse à un sondage ; none : pas de réponse.
export type Outcome = "won" | "missed" | "poll" | "none";

export interface PlayerQuestion {
  id: string;
  text: string;
  kind: QuestionKind;
  answers: string[];
  shuffle: boolean;
  closed: boolean;
  revealed: boolean;
  // Ma réponse, ou null si je n'ai pas répondu.
  choice: number | null;
  // « count sur total ont répondu comme moi » ; null avant ma réponse, après
  // le dévoilement, ou sous MIN_ANSWERS_FOR_PERCENT réponses.
  agree: { count: number; total: number } | null;
  // Présent seulement une fois la question dévoilée.
  result: { counts: number[]; correct: number | null; outcome: Outcome } | null;
}

export interface PlayerView {
  code: string;
  title: string;
  started: boolean;
  // Mon pseudo, ou null si je n'ai pas (ou plus) rejoint la partie.
  me: string | null;
  // Mes points sur les quiz dévoilés (dont ceux restés sans réponse) ; null si je n'ai pas rejoint.
  score: Score | null;
  // Vide tant que la partie n'a pas démarré.
  questions: PlayerQuestion[];
  // Null tant que l'organisateur n'a pas ouvert le classement.
  leaderboard: LeaderboardEntry[] | null;
  // Faux : la page d'une question ne propose ni « Question suivante » ni la liste des questions.
  navigation: boolean;
}

export interface AdminQuestion {
  id: string;
  text: string;
  kind: QuestionKind;
  answers: string[];
  correct: number | null;
  shuffle: boolean;
  place: string;
  closed: boolean;
  revealed: boolean;
  counts: number[];
  answered: number;
}

export interface AdminPlayer {
  name: string;
  answered: number;
  // Le même score que celui que voit le joueur.
  score: Score;
  // Sa réponse à chaque question, dans l'ordre de `questions` (indice d'origine) ; null : pas répondu.
  choices: (number | null)[];
  // Le verdict de chaque réponse, dévoilée ou non (l'organisateur connaît les bonnes réponses).
  outcomes: Outcome[];
}

export interface AdminView {
  code: string;
  title: string;
  started: boolean;
  leaderboardOpen: boolean;
  navigation: boolean;
  questions: AdminQuestion[];
  players: AdminPlayer[];
  leaderboard: LeaderboardEntry[];
}

export type ServerMessage =
  | { type: "state"; view: PlayerView | AdminView }
  | { type: "error"; error: ErrorCode };
