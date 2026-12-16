import { h } from "../lib/dom";

const CONFIRM_DELAY_MS = 4000;

// Action destructive en deux temps : un premier clic demande confirmation, un
// second (dans les 4 secondes) l'exécute. Sans cela, un doigt mal placé exclurait
// un joueur ou dévoilerait une question.
export function confirmButton(label: string, confirmLabel: string, onConfirm: () => void, className = "btn"): HTMLButtonElement {
  const button = h("button", { type: "button", class: className }, label);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    clearTimeout(timer);
    timer = undefined;
    button.textContent = label;
  };
  button.addEventListener("click", () => {
    if (timer === undefined) {
      button.textContent = confirmLabel;
      timer = setTimeout(disarm, CONFIRM_DELAY_MS);
      return;
    }
    disarm();
    onConfirm();
  });
  return button;
}
