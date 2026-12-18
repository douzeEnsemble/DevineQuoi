import { qrBlock } from "../components/qrBlock";
import { h, replaceChildren } from "../lib/dom";
import { routeHash, routeUrl } from "../lib/route";
import { isAdminView } from "./admin";
import type { Deps } from "./deps";
import { md } from "../lib/markdown";
import type { Child } from "../lib/dom";

// Planche de QR codes à imprimer et à poser sur les objets : une carte par
// question, plus une pour rejoindre la partie. Seul le contenu de .sheet
// s'imprime (style.css, @media print).
export function mountPrint(root: HTMLElement, code: string, token: string, deps: Deps): () => void {
  document.title = "QR codes · DevineQuoi";
  const connection = deps.connect(code, { type: "hello", adminToken: token });
  const body = h("div", { class: "page-body" });
  replaceChildren(root, body);

  connection.onView((view) => {
    if (!isAdminView(view)) {
      replaceChildren(body, h("h1", {}, "Lien d'organisateur invalide"), h("a", { href: "#/" }, "Retour à l'accueil"));
      return;
    }
    const print = h("button", { type: "button", class: "btn primary" }, "Imprimer");
    print.addEventListener("click", () => window.print());
    // Un billet : le numéro en grand, l'invitation à scanner. Le texte de la
    // question reste facultatif (.with-text) : posé près de l'objet, il peut donner un indice.
    const card = (qr: HTMLElement, title: string, invite: string, text: Child[], place = "") =>
      h(
        "figure",
        { class: "qr-card" },
        qr,
        h("figcaption", {}, h("strong", { class: "qr-number" }, title), h("span", { class: "qr-invite" }, invite), h("span", { class: "qr-text" }, ...text), place && h("span", { class: "qr-place" }, `Objet : ${place}`), h("span", { class: "qr-code" }, `${view.title} · ${code}`)),
      );
    const sheet = h(
      "div",
      { class: "sheet" },
      card(qrBlock(routeUrl({ name: "game", code }), "QR code pour rejoindre la partie"), "Rejoindre", "Scanne pour rejoindre la partie", [view.title]),
      ...view.questions.map((question, index) =>
        card(qrBlock(routeUrl({ name: "question", code, questionId: question.id }), `QR code de la question ${index + 1}`), `Question ${index + 1}`, "Scanne pour répondre", md(question.text), question.place),
      ),
    );
    const withText = h("input", { id: "with-text", type: "checkbox" });
    withText.addEventListener("change", () => sheet.classList.toggle("with-text", withText.checked));
    replaceChildren(
      body,
      h(
        "div",
        { class: "no-print" },
        h("h1", {}, `QR codes : ${view.title}`),
        h("p", {}, "Découpe chaque carte et pose-la près de l'objet correspondant."),
        !view.started && h("p", { class: "hint" }, "Les numéros suivent l'ordre actuel des questions : imprime une fois l'ordre arrêté, car la partie démarrée ne se réordonne plus."),
        h("p", { class: "hint" }, "À l'impression, laisse l'échelle à 100 % : réduit, un QR code se scanne moins bien."),
        h("label", { class: "check", for: "with-text" }, withText, h("span", {}, "Imprimer aussi le texte des questions (il peut donner un indice)")),
        h("p", { class: "actions" }, print, h("a", { class: "btn", href: routeHash({ name: "admin", code, token }) }, "Retour à la partie")),
      ),
      sheet,
    );
  });
  connection.connect();
  return () => connection.disconnect();
}
