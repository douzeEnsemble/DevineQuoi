import type { GameConnection } from "../lib/connection";
import { h } from "../lib/dom";

// DATA-03 : ce que le serveur a enregistré n'est pas ce qu'on lui a envoyé.
// Une alerte par demande, avec « Renvoyer » ; elle tombe quand la vue porte la
// donnée attendue. La zone est vide (donc muette) tant que tout va bien.
export function unconfirmedAlerts(connection: Pick<GameConnection, "onUnconfirmed" | "onConfirmed">): HTMLElement {
  const zone = h("div", { class: "unconfirmed" });
  // Parcours plutôt que sélecteur : la clé peut contenir un pseudo (guillemets, etc.).
  const remove = (key: string) => Array.from(zone.children).find((row) => row.getAttribute("data-key") === key)?.remove();
  connection.onUnconfirmed(({ key, label, retry }) => {
    remove(key);
    zone.append(h("p", { class: "error", role: "alert", "data-key": key }, label, " ", h("button", { type: "button", class: "btn", click: retry }, "Renvoyer")));
  });
  connection.onConfirmed(remove);
  return zone;
}
