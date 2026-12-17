import type { LeaderboardEntry } from "../../shared/types";

// Rang de chaque ligne d'un classement déjà trié : les égalités partagent leur rang
// et se disent « ex æquo », elles ne sont pas départagées par l'ordre d'affichage.
export interface Ranked {
  entry: LeaderboardEntry;
  rank: number;
  tied: boolean;
}

export function ranked(leaderboard: LeaderboardEntry[]): Ranked[] {
  return leaderboard.map((entry) => ({
    entry,
    rank: 1 + leaderboard.filter((other) => other.points > entry.points).length,
    tied: leaderboard.filter((other) => other.points === entry.points).length > 1,
  }));
}

export function ordinal({ rank, tied }: Pick<Ranked, "rank" | "tied">): string {
  return `${rank}${rank === 1 ? "er" : "e"}${tied ? " à égalité" : ""}`;
}
