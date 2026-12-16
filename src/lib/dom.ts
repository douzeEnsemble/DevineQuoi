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

// Message de statut lu par les lecteurs d'écran : la région existe dès le
// chargement (index.html), seul son texte change (A11Y-08).
export function announce(message: string): void {
  document.getElementById("status")!.textContent = message;
}
