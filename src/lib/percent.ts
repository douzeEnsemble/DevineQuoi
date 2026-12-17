import type { PlayerQuestion } from "../../shared/types";

type Agree = NonNullable<PlayerQuestion["agree"]>;

export function agreeText({ count, total }: Agree): string {
  return `${Math.round((count / total) * 100)} % des joueurs ont répondu comme toi (${count} sur ${total}, tu comptes dedans).`;
}

export function percent(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 100);
}
