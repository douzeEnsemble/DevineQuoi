const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

// Identifiant d'une question (partie de l'adresse du QR) : 8 caractères
// aléatoires, au format que le serveur valide.
export function questionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

// Secret du joueur, propre à l'appareil et au profil.
export function playerId(): string {
  return crypto.randomUUID();
}
