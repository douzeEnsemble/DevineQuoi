// Routage par fragment (#/…) : GitHub Pages n'a pas de repli SPA pour des
// chemins comme /q/ABC, un fragment ne touche jamais le serveur. Il garde
// aussi le jeton d'organisateur hors des journaux.
export type Route =
  | { name: "home" }
  | { name: "question"; code: string; questionId: string }
  | { name: "game"; code: string }
  | { name: "admin"; code: string; token: string }
  | { name: "print"; code: string; token: string }
  // Un lien de l'application, mais abîmé ou tronqué : on le dit plutôt que d'arriver sur l'accueil sans un mot.
  | { name: "broken" };

const CODE = "([A-Za-z0-9]{4,10})";
const QUESTION = "([a-z0-9]{6,12})";
const TOKEN = "([A-Za-z0-9_-]{20,64})";

export function parseRoute(hash: string): Route {
  let m = hash.match(new RegExp(`^#/q/${CODE}/${QUESTION}$`));
  if (m) return { name: "question", code: m[1].toUpperCase(), questionId: m[2] };
  m = hash.match(new RegExp(`^#/p/${CODE}$`));
  if (m) return { name: "game", code: m[1].toUpperCase() };
  m = hash.match(new RegExp(`^#/admin/${CODE}/${TOKEN}$`));
  if (m) return { name: "admin", code: m[1].toUpperCase(), token: m[2] };
  m = hash.match(new RegExp(`^#/print/${CODE}/${TOKEN}$`));
  if (m) return { name: "print", code: m[1].toUpperCase(), token: m[2] };
  if (/^#\/(q|p|admin|print)\//.test(hash)) return { name: "broken" };
  return { name: "home" };
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case "home":
    case "broken":
      return "#/";
    case "question":
      return `#/q/${route.code}/${route.questionId}`;
    case "game":
      return `#/p/${route.code}`;
    case "admin":
      return `#/admin/${route.code}/${route.token}`;
    case "print":
      return `#/print/${route.code}/${route.token}`;
  }
}

// Adresse complète d'une route : celle qu'on met dans un QR ou qu'on partage.
export function routeUrl(route: Route): string {
  return `${location.origin}${location.pathname}${routeHash(route)}`;
}
