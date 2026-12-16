import { qrBlock } from "../components/qrBlock";
import { h, replaceChildren } from "../lib/dom";
import { routeHash, routeUrl } from "../lib/route";
import { isAdminView } from "./admin";
import type { Deps } from "./deps";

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
    const card = (qr: HTMLElement, title: string, text: string) => h("figure", { class: "qr-card" }, qr, h("figcaption", {}, h("strong", {}, title), " ", text));
    replaceChildren(
      body,
      h(
        "div",
        { class: "no-print" },
        h("h1", {}, `QR codes : ${view.title}`),
        h("p", {}, "Découpe chaque carte et pose-la près de l'objet correspondant."),
        h("p", { class: "actions" }, print, h("a", { class: "btn", href: routeHash({ name: "admin", code, token }) }, "Retour à la partie")),
      ),
      h(
        "div",
        { class: "sheet" },
        card(qrBlock(routeUrl({ name: "game", code }), "QR code pour rejoindre la partie"), "Rejoindre", view.title),
        ...view.questions.map((question, index) =>
          card(qrBlock(routeUrl({ name: "question", code, questionId: question.id }), `QR code de la question ${index + 1}`), `Question ${index + 1}`, question.text),
        ),
      ),
    );
  });
  connection.connect();
  return () => connection.disconnect();
}
