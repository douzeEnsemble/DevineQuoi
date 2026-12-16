import { playerId } from "./id";
import { readJson, writeJson } from "./storage";

// Les joueurs de cet appareil. Un profil = un pseudo + un secret (le
// playerId, jamais affiché). « Changer de joueur » choisit un autre profil ou
// en crée un : un enfant joue sur le téléphone d'un adulte sous son propre nom.
export interface Profile {
  id: string;
  name: string;
}

const PROFILES_KEY = "dq:profiles";
const CURRENT_KEY = "dq:current";

export function listProfiles(): Profile[] {
  const stored = readJson<unknown>(PROFILES_KEY, null);
  if (!Array.isArray(stored)) return [];
  return stored.filter((item): item is Profile => typeof item?.id === "string" && typeof item.name === "string");
}

export function currentProfile(): Profile | null {
  const id = readJson<unknown>(CURRENT_KEY, null);
  return listProfiles().find((profile) => profile.id === id) ?? null;
}

export function addProfile(name: string): Profile {
  const profile = { id: playerId(), name };
  writeJson(PROFILES_KEY, [...listProfiles(), profile]);
  writeJson(CURRENT_KEY, profile.id);
  return profile;
}

export function selectProfile(id: string): void {
  writeJson(CURRENT_KEY, id);
}
