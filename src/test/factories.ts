import type { AdminPlayer, AdminQuestion, AdminView, PlayerQuestion, PlayerView } from "../../shared/types";

export function playerQuestion(over: Partial<PlayerQuestion> = {}): PlayerQuestion {
  return { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien", "Un lapin"], shuffle: false, closed: false, revealed: false, choice: null, agree: null, result: null, ...over };
}

export function playerView(over: Partial<PlayerView> = {}): PlayerView {
  return { code: "ABC123", title: "Rallye", started: true, me: "Léa", score: null, questions: [playerQuestion()], leaderboard: null, navigation: true, ...over };
}

export function adminQuestion(over: Partial<AdminQuestion> = {}): AdminQuestion {
  return { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien"], correct: 1, shuffle: false, place: "", closed: false, revealed: false, counts: [0, 0], answered: 0, ...over };
}

// Un joueur sans réponses précisées n'a répondu à rien : une case par question, comme l'envoie le serveur.
export function adminView(over: Partial<AdminView> = {}): AdminView {
  const view: AdminView = { code: "ABC123", title: "Rallye", started: false, leaderboardOpen: false, navigation: true, questions: [], players: [], leaderboard: [], ...over };
  return { ...view, players: view.players.map((player) => (player.choices.length > 0 ? player : { ...player, choices: view.questions.map(() => null), outcomes: view.questions.map(() => "none" as const) })) };
}

export function adminPlayer(over: Partial<AdminPlayer> = {}): AdminPlayer {
  return { name: "Léa", answered: 0, score: { points: 0, total: 0, unanswered: 0 }, choices: [], outcomes: [], ...over };
}
