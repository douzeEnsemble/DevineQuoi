import { qrBlock } from "../components/qrBlock";
import { saveQrButton } from "../components/saveQrButton";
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
  // Les cartes écartées de l'impression ("join" ou l'identifiant d'une question) : la sélection survit à une nouvelle vue du serveur.
  const skipped = new Set<string>();

  connection.onView((view) => {
    if (!isAdminView(view)) {
      replaceChildren(body, h("h1", {}, "Lien d'organisateur invalide"), h("a", { href: "#/" }, "Retour à l'accueil"));
      return;
    }
    const print = h("button", { type: "button", class: "btn primary" }, "Imprimer");
    print.addEventListener("click", () => window.print());
    // Un billet : le numéro en grand, l'invitation à scanner. Le texte de la
    // question reste facultatif (.with-text) : posé près de l'objet, il peut donner un indice.
    const card = (key: string, url: string, qrLabel: string, title: string, invite: string, text: Child[], place = "") =>
      h(
        "figure",
        { class: "qr-card", hidden: skipped.has(key), "data-card": key },
        qrBlock(url, qrLabel),
        h("figcaption", {}, h("strong", { class: "qr-number" }, title), h("span", { class: "qr-invite" }, invite), h("span", { class: "qr-text" }, ...text), place && h("span", { class: "qr-place" }, `Objet : ${place}`), h("span", { class: "qr-code" }, `${view.title} · ${code}`)),
        // Hors de la planche : l'image se garde, la carte seule s'imprime.
        saveQrButton(url, `${code} ${title}`, "btn no-print"),
      );
    const sheet = h(
      "div",
      { class: "sheet" },
      card("join", routeUrl({ name: "game", code }), "QR code pour rejoindre la partie", "Rejoindre", "Scanne pour rejoindre la partie", [view.title]),
      ...view.questions.map((question, index) =>
        card(question.id, routeUrl({ name: "question", code, questionId: question.id }), `QR code de la question ${index + 1}`, `Question ${index + 1}`, "Scanne pour répondre", md(question.text), question.place),
      ),
    );
    // Quoi imprimer : le QR code de la partie suffit souvent (les joueurs y trouvent la liste des questions).
    const choices = [{ key: "join", label: "Rejoindre la partie" }, ...view.questions.map((question, index) => ({ key: question.id, label: `Question ${index + 1}` }))];
    const none = h("p", { class: "warning", role: "status" });
    const boxes = choices.map(({ key }) => h("input", { type: "checkbox", checked: !skipped.has(key), "data-choice": key }));
    const apply = () => {
      boxes.forEach((box, index) => {
        const key = choices[index].key;
        if (box.checked) skipped.delete(key);
        else skipped.add(key);
        sheet.querySelector<HTMLElement>(`[data-card="${key}"]`)!.hidden = !box.checked;
      });
      const empty = boxes.every((box) => !box.checked);
      none.textContent = empty ? "Aucun QR code choisi : il n'y a rien à imprimer." : "";
      print.disabled = empty;
    };
    boxes.forEach((box) => box.addEventListener("change", apply));
    const only = (wanted: (key: string) => boolean) => () => {
      boxes.forEach((box, index) => {
        box.checked = wanted(choices[index].key);
      });
      apply();
    };
    const all = h("button", { type: "button", class: "btn" }, "Tout cocher");
    all.addEventListener("click", only(() => true));
    const joinOnly = h("button", { type: "button", class: "btn" }, "Seulement la partie");
    joinOnly.addEventListener("click", only((key) => key === "join"));
    const picker = h(
      "fieldset",
      { class: "print-choice" },
      h("legend", {}, "QR codes à imprimer"),
      ...choices.map(({ label }, index) => h("label", { class: "check" }, boxes[index], h("span", {}, label))),
      h("p", { class: "actions" }, all, joinOnly),
      none,
    );
    apply();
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
        picker,
        h("label", { class: "check", for: "with-text" }, withText, h("span", {}, "Imprimer aussi le texte des questions (il peut donner un indice)")),
        h("p", { class: "actions" }, print, h("a", { class: "btn", href: routeHash({ name: "admin", code, token }) }, "Retour à la partie")),
      ),
      sheet,
    );
  });
  connection.connect();
  return () => connection.disconnect();
}
