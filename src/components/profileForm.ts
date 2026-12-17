import { LIMITS } from "../../shared/types";
import { h } from "../lib/dom";

let counter = 0;

// Saisie d'un pseudo. Le serveur revalide la longueur et rend le pseudo unique
// (« Léa » → « Léa 2 ») : ce formulaire ne fait que guider la saisie.
export function profileForm(label: string, submitLabel: string, onSubmit: (name: string) => void): HTMLFormElement {
  const id = `profile-name-${counter++}`;
  const input = h("input", { id, type: "text", maxlength: String(LIMITS.player), autocomplete: "nickname", placeholder: "Ex. Léa" });
  // Le message est le nôtre, en français et sous le champ : pas la bulle du navigateur.
  const error = h("p", { class: "error", role: "alert" });
  const form = h("form", { class: "inline-form", novalidate: true }, h("label", { for: id }, label), input, error, h("button", { type: "submit", class: "btn primary" }, submitLabel));
  input.addEventListener("input", () => {
    error.textContent = "";
    input.removeAttribute("aria-invalid");
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = input.value.replace(/\s+/g, " ").trim();
    if (name === "") {
      error.textContent = "Écris un prénom ou un pseudo pour jouer.";
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    onSubmit(name);
  });
  return form;
}
