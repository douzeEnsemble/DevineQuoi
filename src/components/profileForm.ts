import { LIMITS } from "../../shared/types";
import { h } from "../lib/dom";

let counter = 0;

// Saisie d'un pseudo. Le serveur revalide la longueur et rend le pseudo unique
// (« Léa » → « Léa 2 ») : ce formulaire ne fait que guider la saisie.
export function profileForm(label: string, submitLabel: string, onSubmit: (name: string) => void): HTMLFormElement {
  const id = `profile-name-${counter++}`;
  const input = h("input", { id, type: "text", maxlength: String(LIMITS.player), required: true, autocomplete: "nickname" });
  const form = h("form", { class: "inline-form" }, h("label", { for: id }, label), input, h("button", { type: "submit", class: "btn primary" }, submitLabel));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = input.value.replace(/\s+/g, " ").trim();
    if (name !== "") onSubmit(name);
  });
  return form;
}
