import QRCode from "qrcode";

export function renderQrSvg(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    margin: 1,
    // Modules en noir (valeur par défaut), fond transparent.
    color: { light: "#00000000" },
  });
}

// Image à enregistrer : fond blanc (valeur par défaut, vérifiée par les tests : un PNG transparent s'afficherait noir sur noir dans bien des galeries), grande, pour rester nette à l'impression.
export function renderQrPng(text: string): Promise<string> {
  return QRCode.toDataURL(text, { width: 1024, margin: 2 });
}
