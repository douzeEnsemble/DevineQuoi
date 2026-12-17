import type { AdminQuestion, AdminView, PlayerQuestion, PlayerView } from "../../shared/types";

export function playerQuestion(over: Partial<PlayerQuestion> = {}): PlayerQuestion {
  return { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien", "Un lapin"], shuffle: false, closed: false, revealed: false, choice: null, agree: null, result: null, ...over };
}

export function playerView(over: Partial<PlayerView> = {}): PlayerView {
  return { code: "ABC123", title: "Rallye", started: true, me: "Léa", score: null, questions: [playerQuestion()], leaderboard: null, navigation: true, ...over };
}

export function adminQuestion(over: Partial<AdminQuestion> = {}): AdminQuestion {
  return { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien"], correct: 1, shuffle: false, place: "", closed: false, revealed: false, counts: [0, 0], answered: 0, ...over };
}

export function adminView(over: Partial<AdminView> = {}): AdminView {
  return { code: "ABC123", title: "Rallye", started: false, leaderboardOpen: false, navigation: true, questions: [], players: [], leaderboard: [], ...over };
}
