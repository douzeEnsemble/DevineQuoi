// Construction du DOM sans innerHTML : le texte passe toujours par un nœud
// texte, donc rien de ce que saisit un joueur (pseudo, question) n'est
// interprété comme du HTML (SEC-05).
export type Child = Node | string | null | false | undefined;
export type Attrs = Record<string, string | boolean | null | undefined | ((event: Event) => void)>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (typeof value === "function") element.addEventListener(name, value);
    else if (value === true) element.setAttribute(name, "");
    else if (typeof value === "string") element.setAttribute(name, value);
  }
  for (const child of children) {
    if (child) element.append(child);
  }
  return element;
}

export function replaceChildren(parent: Element, ...children: Child[]): void {
  parent.replaceChildren(...children.filter((child): child is Node | string => Boolean(child)));
}

// Durée d'affichage du message de statut : le temps de le lire, pas plus,
// sans quoi il recouvre les boutons de la page.
export const STATUS_DURATION_MS = 6000;
let statusTimer: ReturnType<typeof setTimeout> | undefined;

// Message de statut lu par les lecteurs d'écran : la région existe dès le
// chargement (index.html), seul son texte change (A11Y-08). Un lecteur d'écran
// annonce le texte à son apparition : l'effacer ensuite ne change rien pour lui.
// `quiet` : lue par les lecteurs d'écran seulement, quand la page montre déjà l'information.
export function announce(message: string, quiet = false): void {
  const status = document.getElementById("status")!;
  clearTimeout(statusTimer);
  status.classList.toggle("quiet", quiet);
  status.textContent = message;
  statusTimer = setTimeout(() => {
    status.textContent = "";
  }, STATUS_DURATION_MS);
}
