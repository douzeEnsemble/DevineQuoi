import { LIMITS } from "../../shared/types";
import { createGame } from "../lib/api";
import { h, replaceChildren } from "../lib/dom";
import { ownedGames, playedGames, rememberOwned } from "../lib/games";
import { routeHash } from "../lib/route";
import type { Deps } from "./deps";

const CREATE_ERRORS = {
  invalid: "Le titre n'a pas été accepté. Essaie un titre plus court.",
  rate_limited: "Trop de parties créées à la suite. Réessaie dans une minute.",
  network: "Impossible de joindre le serveur. Vérifie ta connexion.",
};

export function mountHome(root: HTMLElement, { navigate }: Pick<Deps, "navigate">): () => void {
  document.title = "DevineQuoi";
  const error = h("p", { class: "error", role: "alert" });

  const title = h("input", { id: "game-title", type: "text", maxlength: String(LIMITS.title), required: true, placeholder: "Rallye de la maison" });
  const create = h("button", { type: "submit", class: "btn primary" }, "Créer la partie");
  const createForm = h("form", { class: "inline-form" }, h("label", { for: "game-title" }, "Titre de la partie"), title, create);
  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.textContent = "";
    create.disabled = true;
    const result = await createGame(title.value);
    create.disabled = false;
    if (!result.ok) {
      error.textContent = CREATE_ERRORS[result.error];
      return;
    }
    rememberOwned({ code: result.game.code, token: result.game.adminToken, title: title.value.replace(/\s+/g, " ").trim() });
    navigate(routeHash({ name: "admin", code: result.game.code, token: result.game.adminToken }));
  });

  const code = h("input", { id: "game-code", type: "text", maxlength: "10", required: true, autocapitalize: "characters", autocomplete: "off", placeholder: "Ex. K7M2QX" });
  const codeError = h("p", { class: "error", role: "alert" });
  // Le message est entre le champ et le bouton : il se voit sans défiler, à côté du champ en cause.
  const joinForm = h("form", { class: "inline-form" }, h("label", { for: "game-code" }, "Code de la partie"), code, codeError, h("button", { type: "submit", class: "btn" }, "Rejoindre"));
  code.addEventListener("input", () => {
    code.removeAttribute("aria-invalid");
    codeError.textContent = "";
  });
  joinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = code.value.trim();
    if (/^[A-Za-z0-9]{4,10}$/.test(value)) {
      codeError.textContent = "";
      navigate(routeHash({ name: "game", code: value.toUpperCase() }));
    } else {
      codeError.textContent = "Ce code n'est pas valide : 4 à 10 lettres ou chiffres, sans espace ni signe.";
      code.setAttribute("aria-invalid", "true");
      code.focus();
    }
  });

  const owned = ownedGames();
  const played = playedGames();
  replaceChildren(
    root,
    h("h1", {}, "Réponds maintenant, découvre plus tard"),
    h("p", { class: "lead" }, "Un quiz d'objets réels : scanne le QR code posé près d'un objet, réponds, et découvre le résultat quand l'organisateur le dévoile."),
    h("section", { class: "card" }, h("h2", {}, "Organiser une partie"), createForm, error),
    h("section", { class: "card" }, h("h2", {}, "Rejoindre une partie"), h("p", { class: "hint" }, "Le plus simple : scanne le QR code d'un objet. Sinon, tape le code de la partie (4 à 10 lettres ou chiffres)."), joinForm),
    owned.length > 0 &&
      h(
        "section",
        { class: "card" },
        h("h2", {}, "Mes parties organisées"),
        h("ul", { class: "plain-list" }, ...owned.map((game) => h("li", {}, h("a", { href: routeHash({ name: "admin", code: game.code, token: game.token }) }, game.title)))),
      ),
    played.length > 0 &&
      h(
        "section",
        { class: "card" },
        h("h2", {}, "Parties jouées"),
        h("ul", { class: "plain-list" }, ...played.map((game) => h("li", {}, h("a", { href: routeHash({ name: "game", code: game.code }) }, game.title)))),
      ),
  );
  return () => {};
}
