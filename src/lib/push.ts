// Active les notifications de résultat pour une partie : permission, clé
// publique du serveur, abonnement du navigateur, puis enregistrement de
// l'adresse auprès de la partie. Les appels au navigateur sont injectés
// (pushBrowser.ts) pour que l'enchaînement se teste sans navigateur.
export interface PushDeps {
  supported(): boolean;
  vapidKey(): Promise<string | null>;
  requestPermission(): Promise<NotificationPermission>;
  subscribe(key: string): Promise<string>;
  register(endpoint: string): Promise<boolean>;
}

export type PushOutcome = "enabled" | "denied" | "unsupported" | "failed";

export async function enableNotifications(deps: PushDeps): Promise<PushOutcome> {
  if (!deps.supported()) return "unsupported";
  try {
    // La clé d'abord : si le serveur ne sait pas envoyer de push, inutile de
    // demander la permission.
    const key = await deps.vapidKey();
    if (key === null) return "unsupported";
    if ((await deps.requestPermission()) !== "granted") return "denied";
    return (await deps.register(await deps.subscribe(key))) ? "enabled" : "failed";
  } catch {
    return "failed";
  }
}

export const PUSH_MESSAGES: Record<PushOutcome, string> = {
  enabled: "C'est noté : tu seras prévenu quand un résultat sera dévoilé.",
  denied: "Notifications refusées. Tu peux les autoriser dans les réglages du navigateur, ou revenir sur cette page.",
  unsupported: "Ce navigateur ne permet pas les notifications (sur iPhone, installe d'abord l'app sur l'écran d'accueil). Garde la page ouverte ou reviens plus tard.",
  failed: "Impossible d'activer les notifications pour le moment.",
};

// La clé publique VAPID arrive en base64url ; l'abonnement la veut en octets.
export function keyToBytes(key: string): Uint8Array {
  const base64 = key.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}
