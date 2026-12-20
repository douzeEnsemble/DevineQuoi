import { resolveId } from "./reducer";
import { MIN_ANSWERS_FOR_PERCENT } from "../shared/types";
import type { AdminView, GameState, LeaderboardEntry, PlayerQuestion, PlayerView, Question } from "../shared/types";

// Ce que chaque client a le droit de voir. L'état complet contient les
// réponses de tous et les secrets des joueurs : il ne sort jamais du serveur.

function counts(state: GameState, question: Question): number[] {
  const result = question.answers.map(() => 0);
  for (const answer of state.answers) {
    if (answer.questionId === question.id) result[answer.choice]++;
  }
  return result;
}

// Points d'un joueur : bonnes réponses aux quiz dévoilés.
function points(state: GameState, playerId: string): number {
  return state.answers.filter((answer) => {
    if (answer.playerId !== playerId) return false;
    const question = state.questions.find((candidate) => candidate.id === answer.questionId)!;
    return question.revealed && question.correct === answer.choice;
  }).length;
}

function leaderboard(state: GameState): LeaderboardEntry[] {
  // Seuls ceux qui ont répondu au moins une fois : ouvrir la liste ne vaut pas participer.
  return state.players
    .filter((player) => state.answers.some((answer) => answer.playerId === player.id))
    .map((player) => ({ name: player.name, points: points(state, player.id) }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

function playerQuestion(state: GameState, question: Question, playerId: string | null): PlayerQuestion {
  const tally = counts(state, question);
  const total = tally.reduce((sum, count) => sum + count, 0);
  const mine = state.answers.find((answer) => answer.playerId === playerId && answer.questionId === question.id);
  const choice = mine ? mine.choice : null;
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
    result: question.revealed ? { counts: tally, correct: question.correct } : null,
  };
}

export function playerView(state: GameState, asked: string | null): PlayerView {
  const playerId = resolveId(state, asked);
  const me = state.players.find((player) => player.id === playerId);
  const scored = state.questions.filter((question) => question.revealed && question.kind === "quiz").length;
  return {
    code: state.code,
    title: state.title,
    started: state.started,
    me: me ? me.name : null,
    score: me ? { points: points(state, me.id), total: scored } : null,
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
      const mine = state.answers.filter((answer) => answer.playerId === player.id);
      return {
        name: player.name,
        answered: mine.length,
        points: points(state, player.id),
        choices: state.questions.map((question) => mine.find((answer) => answer.questionId === question.id)?.choice ?? null),
      };
    }),
    leaderboard: leaderboard(state),
  };
}
