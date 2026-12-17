import type { ErrorCode } from "../../shared/types";

const MESSAGES: Record<ErrorCode, string> = {
  forbidden: "Cette action est réservée à l'organisateur.",
  invalid: "Cette saisie n'est pas valide.",
  started: "La partie a déjà démarré : cette question ne peut plus être modifiée (elle a des réponses ou son résultat est dévoilé).",
  not_started: "La partie n'a pas encore commencé.",
  no_questions: "Ajoute au moins une question avant de démarrer.",
  too_many_questions: "Il y a déjà le nombre maximal de questions.",
  duplicate_question: "Cette question existe déjà.",
  unknown_question: "Cette question n'existe pas.",
  unknown_player: "Joueur inconnu : rejoins la partie d'abord.",
  banned: "L'organisateur t'a retiré de cette partie.",
  full: "La partie est complète.",
  closed: "Les réponses à cette question sont fermées.",
  already_answered: "Tu as déjà répondu à cette question.",
};

const CREATE_MESSAGES = {
  invalid: "Le titre n'a pas été accepté. Essaie un titre plus court.",
  rate_limited: "Trop de parties créées à la suite. Réessaie dans une minute.",
  network: "Impossible de joindre le serveur. Vérifie ta connexion.",
};

export function createErrorText(error: keyof typeof CREATE_MESSAGES): string {
  return CREATE_MESSAGES[error];
}

export function errorText(code: ErrorCode): string {
  return MESSAGES[code];
}
