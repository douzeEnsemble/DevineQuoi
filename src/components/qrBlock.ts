import { h } from "../lib/dom";
import { renderQrSvg } from "../lib/qr";

// Le SVG vient de la bibliothèque qrcode à partir d'une adresse de l'app :
// aucune saisie d'utilisateur n'y entre, l'insertion en HTML est sûre.
export function qrBlock(url: string, label: string): HTMLElement {
  const box = h("div", { class: "qr", role: "img", "aria-label": label });
  void renderQrSvg(url).then((svg) => {
    box.innerHTML = svg;
  });
  return box;
}
