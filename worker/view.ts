import { resolveId } from "./reducer";
import { MIN_ANSWERS_FOR_PERCENT } from "../shared/types";
import type { AdminView, GameState, LeaderboardEntry, Outcome, PlayerQuestion, PlayerView, Question, Score } from "../shared/types";

// Ce que chaque client a le droit de voir. L'état complet contient les
// réponses de tous et les secrets des joueurs : il ne sort jamais du serveur.

function counts(state: GameState, question: Question): number[] {
  const result = question.answers.map(() => 0);
  for (const answer of state.answers) {
    if (answer.questionId === question.id) result[answer.choice]++;
  }
  return result;
}

function choiceOf(state: GameState, question: Question, playerId: string | null): number | null {
  const mine = state.answers.find((answer) => answer.playerId === playerId && answer.questionId === question.id);
  return mine ? mine.choice : null;
}

// Le seul endroit où une réponse est jugée : le score, la page du joueur et celle de l'organisateur en découlent.
export function outcome(question: Question, choice: number | null): Outcome {
  if (choice === null) return "none";
  if (question.correct === null) return "poll";
  return choice === question.correct ? "won" : "missed";
}

// Score d'un joueur : les verdicts de ses quiz dévoilés, y compris ceux restés sans réponse.
function score(state: GameState, playerId: string): Score {
  const verdicts = state.questions.filter((question) => question.revealed && question.kind === "quiz").map((question) => outcome(question, choiceOf(state, question, playerId)));
  return { points: verdicts.filter((verdict) => verdict === "won").length, total: verdicts.length, unanswered: verdicts.filter((verdict) => verdict === "none").length };
}

function leaderboard(state: GameState): LeaderboardEntry[] {
  // Seuls ceux qui ont répondu au moins une fois : ouvrir la liste ne vaut pas participer.
  return state.players
    .filter((player) => state.answers.some((answer) => answer.playerId === player.id))
    .map((player) => ({ name: player.name, points: score(state, player.id).points }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

function playerQuestion(state: GameState, question: Question, playerId: string | null): PlayerQuestion {
  const tally = counts(state, question);
  const total = tally.reduce((sum, count) => sum + count, 0);
  const choice = choiceOf(state, question, playerId);
  return {
    id: question.id,
    text: question.text,
    kind: question.kind,
    answers: question.answers,
    shuffle: question.shuffle,
    closed: question.closed,
    revealed: question.revealed,
    choice,
    agree: choice !== null && !question.revealed && total >= MIN_ANSWERS_FOR_PERCENT ? { count: tally[choice], total } : null,
    result: question.revealed ? { counts: tally, correct: question.correct, outcome: outcome(question, choice) } : null,
  };
}

export function playerView(state: GameState, asked: string | null): PlayerView {
  const playerId = resolveId(state, asked);
  const me = state.players.find((player) => player.id === playerId);
  return {
    code: state.code,
    title: state.title,
    started: state.started,
    me: me ? me.name : null,
    score: me ? score(state, me.id) : null,
    questions: state.started ? state.questions.map((question) => playerQuestion(state, question, playerId)) : [],
    leaderboard: state.leaderboardOpen ? leaderboard(state) : null,
    navigation: state.navigation !== false,
  };
}

export function adminView(state: GameState): AdminView {
  return {
    code: state.code,
    title: state.title,
    started: state.started,
    leaderboardOpen: state.leaderboardOpen,
    navigation: state.navigation !== false,
    questions: state.questions.map((question) => {
      const tally = counts(state, question);
      return {
        id: question.id,
        text: question.text,
        kind: question.kind,
        answers: question.answers,
        correct: question.correct,
        shuffle: question.shuffle,
        place: question.place,
        closed: question.closed,
        revealed: question.revealed,
        counts: tally,
        answered: tally.reduce((sum, count) => sum + count, 0),
      };
    }),
    // Le détail par joueur : l'organisateur suit la partie et vérifie les scores (il connaît déjà les bonnes réponses).
    players: state.players.map((player) => {
      const choices = state.questions.map((question) => choiceOf(state, question, player.id));
      return {
        name: player.name,
        answered: choices.filter((choice) => choice !== null).length,
        score: score(state, player.id),
        choices,
        outcomes: state.questions.map((question, index) => outcome(question, choices[index])),
      };
    }),
    leaderboard: leaderboard(state),
  };
}
