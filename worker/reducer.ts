import { LIMITS } from "../shared/types";
import type { ClientMessage, ErrorCode, GameState, Question, QuestionInput } from "../shared/types";

// Toute la logique métier de la partie : fonction pure, sans entrée-sortie,
// qui modifie l'état en place. Qui a le droit d'envoyer quel message (jeton
// d'organisateur) se décide dans la coque, avant l'appel (isAdminMessage).
export type Result = { ok: true; revealed: string[] } | { ok: false; error: ErrorCode };

const ID_PATTERN = /^[a-z0-9]{6,12}$/;
const PLAYER_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

const ok = (revealed: string[] = []): Result => ({ ok: true, revealed });
const fail = (error: ErrorCode): Result => ({ ok: false, error });

// Une partie neuve, éventuellement copiée d'une autre : mêmes questions (validées une à une, comme à
// l'ajout) et même réglage de navigation, sans joueur ni réponse. Une seule question refusée : pas de partie.
export function createGame(code: string, title: string, copy: { questions?: unknown; navigation?: unknown } = {}): GameState | null {
  const cleaned = clean(title, LIMITS.title);
  if (cleaned === null) return null;
  const state: GameState = { code, title: cleaned, started: false, questions: [], players: [], answers: [], banned: [], leaderboardOpen: false, navigation: copy.navigation !== false };
  if (copy.questions === undefined) return state;
  if (!Array.isArray(copy.questions)) return null;
  for (const question of copy.questions) {
    if (Object(question) !== question || !applyMessage(state, { type: "addQuestion", question }).ok) return null;
  }
  return state;
}

export function isAdminMessage(msg: ClientMessage): boolean {
  return msg.type !== "join" && msg.type !== "answer";
}

// Le joueur que désigne cet identifiant, une fois les fusions appliquées.
export function resolveId<T extends string | null>(state: GameState, playerId: T): T | string {
  return playerId === null ? playerId : (state.aliases?.[playerId] ?? playerId);
}

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 0 && text.length <= max ? text : null;
}

function isIndex(value: unknown, length: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < length;
}

// Facultatif : absent ou blanc, c'est "" ; sinon un texte borné.
function cleanPlace(value: unknown): string | null {
  if (value === undefined || (typeof value === "string" && value.trim() === "")) return "";
  return clean(value, LIMITS.place);
}

function buildQuestion(input: QuestionInput): Question | null {
  const text = clean(input.text, LIMITS.question);
  if (text === null || typeof input.id !== "string" || !ID_PATTERN.test(input.id)) return null;
  if (input.kind !== "quiz" && input.kind !== "poll") return null;
  if (!Array.isArray(input.answers)) return null;
  if (input.answers.length < LIMITS.minAnswers || input.answers.length > LIMITS.maxAnswers) return null;
  const answers = input.answers.map((answer) => clean(answer, LIMITS.answer));
  if (answers.some((answer) => answer === null) || new Set(answers).size !== answers.length) return null;
  const quiz = input.kind === "quiz";
  if (quiz && !isIndex(input.correct, answers.length)) return null;
  const place = cleanPlace(input.place);
  if (place === null) return null;
  return {
    id: input.id,
    text,
    kind: input.kind,
    answers: answers as string[],
    correct: quiz ? input.correct : null,
    // Tolérant : un client resté sur l'ancienne version n'envoie pas ce champ.
    shuffle: input.shuffle === true,
    place,
    closed: false,
    revealed: false,
  };
}

function uniqueName(state: GameState, name: string): string {
  const taken = new Set(state.players.map((player) => player.name.toLowerCase()));
  let candidate = name;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${name} ${n}`;
  return candidate;
}

function reveal(question: Question): string[] {
  if (question.revealed) return [];
  question.closed = true;
  question.revealed = true;
  return [question.id];
}

export function applyMessage(state: GameState, msg: ClientMessage): Result {
  switch (msg.type) {
    case "setTitle": {
      if (state.started) return fail("started");
      const title = clean(msg.title, LIMITS.title);
      if (title === null) return fail("invalid");
      state.title = title;
      return ok();
    }
    case "setNavigation": {
      if (typeof msg.allowed !== "boolean") return fail("invalid");
      state.navigation = msg.allowed;
      return ok();
    }
    case "addQuestion": {
      if (state.started) return fail("started");
      if (state.questions.length >= LIMITS.questions) return fail("too_many_questions");
      const question = buildQuestion(msg.question);
      if (question === null) return fail("invalid");
      if (state.questions.some((existing) => existing.id === question.id)) return fail("duplicate_question");
      state.questions.push(question);
      return ok();
    }
    case "updateQuestion": {
      const question = buildQuestion(msg.question);
      if (question === null) return fail("invalid");
      const index = state.questions.findIndex((existing) => existing.id === question.id);
      if (index === -1) return fail("unknown_question");
      const existing = state.questions[index];
      // Une fois la partie démarrée, une coquille se corrige tant que personne n'a répondu
      // et que le résultat n'est pas dévoilé : après, des réponses ou un résultat seraient faussés.
      if (state.started && (existing.revealed || state.answers.some((answer) => answer.questionId === existing.id))) return fail("started");
      state.questions[index] = { ...question, closed: existing.closed };
      return ok();
    }
    case "moveQuestion": {
      if (state.started) return fail("started");
      const index = state.questions.findIndex((question) => question.id === msg.id);
      if (index === -1) return fail("unknown_question");
      const target = msg.direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= state.questions.length) return ok();
      [state.questions[index], state.questions[target]] = [state.questions[target], state.questions[index]];
      return ok();
    }
    case "removeQuestion": {
      if (state.started) return fail("started");
      const index = state.questions.findIndex((question) => question.id === msg.id);
      if (index === -1) return fail("unknown_question");
      state.questions.splice(index, 1);
      return ok();
    }
    case "start": {
      if (state.started) return fail("started");
      if (state.questions.length === 0) return fail("no_questions");
      state.started = true;
      return ok();
    }
    case "closeQuestion": {
      if (!state.started) return fail("not_started");
      const question = state.questions.find((candidate) => candidate.id === msg.id);
      if (!question) return fail("unknown_question");
      question.closed = true;
      return ok();
    }
    case "revealQuestion": {
      if (!state.started) return fail("not_started");
      const question = state.questions.find((candidate) => candidate.id === msg.id);
      if (!question) return fail("unknown_question");
      return ok(reveal(question));
    }
    case "revealAll": {
      if (!state.started) return fail("not_started");
      return ok(state.questions.flatMap(reveal));
    }
    case "openLeaderboard": {
      if (!state.started) return fail("not_started");
      state.leaderboardOpen = true;
      return ok();
    }
    case "kickPlayer": {
      const player = state.players.find((candidate) => candidate.name === msg.name);
      if (!player) return fail("unknown_player");
      state.players = state.players.filter((candidate) => candidate !== player);
      state.answers = state.answers.filter((answer) => answer.playerId !== player.id);
      state.banned.push(player.id);
      return ok();
    }
    case "clearAnswers": {
      // Une réponse donnée par erreur (le téléphone d'un enfant, un doigt trop vif) : le joueur
      // peut répondre de nouveau aux questions encore ouvertes ; un résultat dévoilé reste acquis.
      const player = state.players.find((candidate) => candidate.name === msg.name);
      if (!player) return fail("unknown_player");
      const revealed = new Set(state.questions.filter((question) => question.revealed).map((question) => question.id));
      state.answers = state.answers.filter((answer) => answer.playerId !== player.id || revealed.has(answer.questionId));
      return ok();
    }
    case "mergePlayers": {
      const from = state.players.find((candidate) => candidate.name === msg.from);
      const into = state.players.find((candidate) => candidate.name === msg.into);
      if (!from || !into) return fail("unknown_player");
      if (from === into) return fail("invalid");
      // Les réponses déjà données par le joueur conservé priment sur celles de l'autre pseudo.
      const answered = new Set(state.answers.filter((answer) => answer.playerId === into.id).map((answer) => answer.questionId));
      state.answers = state.answers.filter((answer) => answer.playerId !== from.id || !answered.has(answer.questionId));
      for (const answer of state.answers) if (answer.playerId === from.id) answer.playerId = into.id;
      state.players = state.players.filter((candidate) => candidate !== from);
      // L'appareil de l'ancien pseudo y reste relié : il n'a pas à se réinscrire.
      const aliases = state.aliases ?? {};
      for (const [oldId, target] of Object.entries(aliases)) if (target === from.id) aliases[oldId] = into.id;
      aliases[from.id] = into.id;
      state.aliases = aliases;
      return ok();
    }
    case "deleteGame":
      // Rien à changer dans l'état : la coque (gameRoom.ts) vide le stockage et ferme les connexions.
      return ok();
    case "join": {
      if (!state.started) return fail("not_started");
      if (typeof msg.playerId !== "string" || !PLAYER_ID_PATTERN.test(msg.playerId)) return fail("invalid");
      if (state.banned.includes(msg.playerId)) return fail("banned");
      const known = resolveId(state, msg.playerId);
      if (state.players.some((player) => player.id === known)) return ok();
      if (state.players.length >= LIMITS.players) return fail("full");
      const name = clean(msg.name, LIMITS.player);
      if (name === null) return fail("invalid");
      state.players.push({ id: msg.playerId, name: uniqueName(state, name) });
      return ok();
    }
    case "answer": {
      if (!state.started) return fail("not_started");
      const playerId = resolveId(state, msg.playerId);
      if (!state.players.some((player) => player.id === playerId)) return fail("unknown_player");
      const question = state.questions.find((candidate) => candidate.id === msg.questionId);
      if (!question) return fail("unknown_question");
      if (question.closed) return fail("closed");
      if (!isIndex(msg.choice, question.answers.length)) return fail("invalid");
      // Tant que la question est ouverte, une nouvelle réponse remplace la précédente.
      const previous = state.answers.find((answer) => answer.playerId === playerId && answer.questionId === msg.questionId);
      if (previous) previous.choice = msg.choice;
      else state.answers.push({ questionId: msg.questionId, playerId, choice: msg.choice });
      return ok();
    }
  }
}
