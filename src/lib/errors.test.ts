import { describe, expect, it } from "vitest";
import type { ErrorCode } from "../../shared/types";
import { createErrorText, errorText } from "./errors";

const CODES: Record<ErrorCode, string> = {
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

describe("errorText", () => {
  it.each(Object.entries(CODES))("dit en français ce que signifie %s", (code, text) => {
    expect(errorText(code as ErrorCode)).toBe(text);
  });
});

describe("createErrorText", () => {
  it("dit pourquoi une partie n'a pas pu être créée", () => {
    expect([createErrorText("invalid"), createErrorText("rate_limited"), createErrorText("network")]).toEqual([
      "Le titre n'a pas été accepté. Essaie un titre plus court.",
      "Trop de parties créées à la suite. Réessaie dans une minute.",
      "Impossible de joindre le serveur. Vérifie ta connexion.",
    ]);
  });
});
