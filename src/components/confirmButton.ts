import { announce, h } from "../lib/dom";

export const CONFIRM_DELAY_MS = 4000;

const armedMessage = (confirmLabel: string) => `${confirmLabel}. Appuie de nouveau dans ${CONFIRM_DELAY_MS / 1000} secondes pour confirmer.`;

// Action destructive en deux temps : un premier clic demande confirmation, un
// second (dans les 4 secondes) l'exécute. Sans cela, un doigt mal placé exclurait
// un joueur ou dévoilerait une question.
// `subject` : sur qui porte l'action (un joueur, une question), dit au lecteur d'écran et sur le bouton armé.
export function confirmButton(label: string, confirmLabel: string, onConfirm: () => void, className = "btn", subject = ""): HTMLButtonElement {
  const armedLabel = subject === "" ? confirmLabel : `${confirmLabel} ${subject}`;
  const button = h("button", { type: "button", class: className, "aria-label": subject === "" ? null : `${label} (${subject})` }, label);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    clearTimeout(timer);
    timer = undefined;
    button.textContent = label;
    if (subject !== "") button.setAttribute("aria-label", `${label} (${subject})`);
    button.classList.remove("is-armed");
  };
  button.addEventListener("click", () => {
    if (timer === undefined) {
      button.textContent = armedLabel;
      button.removeAttribute("aria-label");
      button.style.setProperty("--delay", `${CONFIRM_DELAY_MS}ms`);
      button.classList.add("is-armed");
      // Le texte du bouton change sous le doigt : un lecteur d'écran n'est pas toujours prévenu.
      announce(armedMessage(armedLabel), true);
      timer = setTimeout(disarm, CONFIRM_DELAY_MS);
      return;
    }
    disarm();
    // L'invitation à confirmer n'a plus lieu d'être une fois l'action faite.
    if (document.getElementById("status")?.textContent === armedMessage(armedLabel)) announce("", true);
    onConfirm();
  });
  return button;
}
