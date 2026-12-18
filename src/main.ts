import "./style.css";
import { registerSW } from "virtual:pwa-register";
import { prefsButton } from "./components/prefs";
import { showUpdateBanner, watchOffline } from "./components/pwaBanner";
import { applyAccessibilityPreference, getAccessibilityPreference } from "./lib/accessibilityPreference";
import { GameConnection } from "./lib/connection";
import { announce, h } from "./lib/dom";
import { parseRoute } from "./lib/route";
import { applyTheme, getThemePreference } from "./lib/theme";
import { initUpdatePrompt } from "./lib/updatePrompt";
import { appVersion } from "./lib/appVersion";
import { mountAdmin } from "./views/admin";
import type { Deps } from "./views/deps";
import { mountGame } from "./views/game";
import { mountHome } from "./views/home";
import { mountPrint } from "./views/print";
import { mountQuestion } from "./views/question";

// Appliqué avant le premier rendu : pas de flash de thème clair.
applyTheme(getThemePreference());
applyAccessibilityPreference(getAccessibilityPreference());

const main = document.getElementById("main")!;
document.getElementById("prefs")!.append(prefsButton());
document.getElementById("version")!.textContent = appVersion;

const deps: Deps = {
  navigate: (hash) => {
    location.hash = hash;
  },
  connect: (code, hello) => new GameConnection(code, hello),
};

let cleanup: () => void = () => {};

function render(): void {
  cleanup();
  announce("");
  const route = parseRoute(location.hash);
  switch (route.name) {
    case "question":
      cleanup = mountQuestion(main, route.code, route.questionId, deps);
      break;
    case "game":
      cleanup = mountGame(main, route.code, deps);
      break;
    case "admin":
      cleanup = mountAdmin(main, route.code, route.token, deps);
      break;
    case "print":
      cleanup = mountPrint(main, route.code, route.token, deps);
      break;
    case "broken": {
      // Un QR tronqué ou un lien abîmé : on le dit, au-dessus de l'accueil où l'on peut saisir le code.
      const stop = mountHome(main, deps);
      main.prepend(h("p", { class: "error", role: "alert" }, "Ce lien est incomplet ou abîmé. Rescanne le QR code, ou saisis le code de la partie."));
      cleanup = stop;
      break;
    }
    default:
      cleanup = mountHome(main, deps);
  }
  main.focus({ preventScroll: true });
}

window.addEventListener("hashchange", render);
render();

watchOffline();
initUpdatePrompt({ register: registerSW, showBanner: showUpdateBanner });
