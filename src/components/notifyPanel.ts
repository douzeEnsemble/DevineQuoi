import { h, announce } from "../lib/dom";
import { notificationsEnabled, setNotificationsEnabled } from "../lib/games";
import { PUSH_MESSAGES } from "../lib/push";
import type { PushOutcome } from "../lib/push";

// Invite à activer les notifications de résultat pour CETTE partie seulement.
export function notifyPanel(code: string, enable: () => Promise<PushOutcome>): HTMLElement {
  const panel = h("div", { class: "notify" });
  const enabledText = "Tu seras prévenu quand un résultat sera dévoilé.";

  if (notificationsEnabled(code)) {
    panel.append(h("p", {}, enabledText));
    return panel;
  }

  const button = h("button", { type: "button", class: "btn" }, "Me prévenir des résultats");
  const note = h("p", { class: "hint" }, "Les notifications ne concernent que cette partie.");
  button.addEventListener("click", async () => {
    button.disabled = true;
    const outcome = await enable();
    announce(PUSH_MESSAGES[outcome]);
    if (outcome === "enabled") {
      setNotificationsEnabled(code);
      panel.replaceChildren(h("p", {}, enabledText));
    } else {
      note.textContent = PUSH_MESSAGES[outcome];
      button.disabled = false;
    }
  });
  panel.append(button, note);
  return panel;
}
