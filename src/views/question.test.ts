// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addProfile, currentProfile } from "../lib/profiles";
import { fakeConnection } from "../test/fakeConnection";
import { playerQuestion, playerView } from "../test/factories";
import { seenResults } from "../lib/memo";
import { SEND_TIMEOUT_MS, mountQuestion, nextQuestion } from "./question";

let root: HTMLElement;
let connection: ReturnType<typeof fakeConnection>;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="status" role="status"></div>';
  root = document.createElement("main");
  document.body.append(root);
  connection = fakeConnection();
  addProfile("Léa");
  mountQuestion(root, "ABC123", "q1abcd9z", { navigate: vi.fn(), connect: () => connection });
});

afterEach(() => vi.useRealTimers());

const text = () => root.querySelector(".page-body")!.textContent;
const links = () => Array.from(root.querySelectorAll(".page-body a")).map((a) => [a.textContent, a.getAttribute("href")]);

describe("avant le démarrage et question inconnue", () => {
  it("attend le début de la partie", () => {
    connection.emitView(playerView({ started: false, questions: [] }));
    expect(root.querySelector("h1")!.textContent).toBe("Rallye");
    expect(text()).toContain("La partie n'a pas encore commencé. Cette page se mettra à jour toute seule.");
    expect(links()).toEqual([["Voir la partie", "#/p/ABC123"]]);
    expect(document.title).toBe("Rallye · DevineQuoi");
  });

  it("dit qu'une question n'existe pas", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ id: "autre123" })] }));
    expect(root.querySelector("h1")!.textContent).toBe("Question introuvable");
    expect(text()).toContain("Cette question n'existe pas dans cette partie.");
    expect(links()).toEqual([["Voir toutes les questions", "#/p/ABC123"]]);
  });
});

describe("répondre", () => {
  it("dit « Choisis une réponse. » sous la liste, dans la page, et l'efface au choix", () => {
    connection.emitView(playerView());
    const form = root.querySelector("form")!;
    expect(form.hasAttribute("novalidate")).toBe(true);
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(form.querySelector(".error")!.textContent).toBe("Choisis une réponse.");
    expect(connection.send).not.toHaveBeenCalled();
    form.dispatchEvent(new Event("change"));
    expect(form.querySelector(".error")!.textContent).toBe("");
  });

  it("propose les réponses, sans en présélectionner, et prévient qu'on peut la changer", () => {
    connection.emitView(playerView());
    expect(root.querySelector(".page-body > .hint")!.textContent).toBe("Question 1 sur 1 · Rallye");
    expect(root.querySelector("h1")!.textContent).toBe("Que voit-on\u202f?");
    expect(document.title).toBe("Que voit-on ? · DevineQuoi");
    const radios = Array.from(root.querySelectorAll<HTMLInputElement>("input[type=radio]"));
    expect(radios.map((r) => r.value)).toEqual(["0", "1", "2"]);
    expect(radios.every((r) => r.name === "choice" && r.required && !r.checked)).toBe(true);
    expect(Array.from(root.querySelectorAll("label.choice")).map((l) => l.textContent)).toEqual(["Un chat", "Un chien", "Un lapin"]);
    expect(root.querySelector("legend")!.textContent).toBe("Choisis ta réponse");
    expect(root.querySelector("form button")!.textContent).toBe("Valider ma réponse");
    expect(root.querySelector("form .hint")!.textContent).toBe("Tu pourras la changer tant que la question est ouverte. Le résultat sera dévoilé plus tard par l'organisateur.");
  });

  it("envoie la réponse choisie et bloque le bouton en attendant le serveur", () => {
    vi.useFakeTimers();
    connection.emitView(playerView());
    const radios = root.querySelectorAll<HTMLInputElement>("input[type=radio]");
    radios[2].checked = true;
    const event = new Event("submit", { cancelable: true });
    root.querySelector("form")!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "answer", playerId: currentProfile()!.id, questionId: "q1abcd9z", choice: 2 });
    expect(root.querySelector<HTMLButtonElement>("form button")!.disabled).toBe(true);
  });

  it("n'envoie rien tant qu'aucune réponse n'est choisie", () => {
    connection.emitView(playerView());
    root.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(connection.send).not.toHaveBeenCalled();
    expect(root.querySelector<HTMLButtonElement>("form button")!.disabled).toBe(false);
  });

  it("dit « Envoi… » après l'envoi, et rend la main si le serveur ne répond pas", () => {
    vi.useFakeTimers();
    connection.emitView(playerView());
    const form = root.querySelector("form")!;
    const button = form.querySelector("button")!;
    root.querySelectorAll<HTMLInputElement>("input[type=radio]")[0].checked = true;
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(button.textContent).toBe("Envoi de ta réponse…");
    expect(button.disabled).toBe(true);
    vi.advanceTimersByTime(SEND_TIMEOUT_MS);
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe("Valider ma réponse");
    expect(document.getElementById("status")!.textContent).toBe("Ta réponse n'a pas reçu de confirmation : vérifie ta connexion, puis valide de nouveau.");
  });

  it("ne dit rien si la page a déjà changé (réponse reçue) quand le délai d'envoi passe", () => {
    vi.useFakeTimers();
    connection.emitView(playerView());
    const form = root.querySelector("form")!;
    root.querySelectorAll<HTMLInputElement>("input[type=radio]")[0].checked = true;
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    vi.advanceTimersByTime(SEND_TIMEOUT_MS);
    expect(document.getElementById("status")!.textContent).not.toContain("confirmation");
  });

  it("met « Toutes les questions » en bouton et « Question suivante » en simple lien", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 }), playerQuestion({ id: "q2abcdef" })] }));
    const [next, all] = Array.from(root.querySelectorAll<HTMLAnchorElement>(".nav-links a"));
    expect([next.textContent, next.className, all.textContent, all.className]).toEqual(["Question suivante", "", "Toutes les questions", "btn"]);
  });

  it("navigation coupée : ni suite ni liste des questions, mais « Mes réponses » dès qu'il y en a une", () => {
    const others = { id: "q2abcdef" };
    const states = [
      playerQuestion({ choice: 0 }),
      playerQuestion({ choice: 0, revealed: true, result: { counts: [1, 0, 0], correct: 0, outcome: "won" } }),
    ];
    for (const question of states) {
      connection.emitView(playerView({ navigation: false, questions: [question, playerQuestion(others)] }));
      expect(links()).toEqual([["Mes réponses", "#/p/ABC123"]]);
    }
    // Une autre question déjà répondue suffit, y compris depuis une question encore ouverte ou fermée.
    for (const question of [playerQuestion(), playerQuestion({ closed: true })]) {
      connection.emitView(playerView({ navigation: false, questions: [question, playerQuestion({ ...others, choice: 1 })] }));
      expect(links()).toEqual([["Mes réponses", "#/p/ABC123"]]);
    }
  });

  it("navigation coupée et rien de répondu : aucun lien, à chaque état de la question", () => {
    for (const question of [playerQuestion(), playerQuestion({ closed: true })]) {
      connection.emitView(playerView({ navigation: false, questions: [question, playerQuestion({ id: "q2abcdef" })] }));
      expect(links()).toEqual([]);
    }
    expect(root.querySelector("a")).toBeNull();
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion({ closed: true })] }));
    expect(root.querySelector(".nav-links")).toBeNull();
  });

  it("« Mes réponses » est un bouton dans un bloc de navigation", () => {
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion({ choice: 0 })] }));
    const link = root.querySelector<HTMLAnchorElement>("p.nav-links a")!;
    expect([link.textContent, link.className]).toEqual(["Mes réponses", "btn"]);
  });

  it("la page se refait quand la navigation change ou qu'une autre question est répondue", () => {
    // Une question fermée n'est jamais « la suivante » : seul le fait d'y avoir répondu change la page.
    const other = { id: "q2abcdef", closed: true };
    connection.emitView(playerView({ questions: [playerQuestion(), playerQuestion(other)] }));
    expect(links()).toEqual([["Toutes les questions", "#/p/ABC123"]]);
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion(), playerQuestion(other)] }));
    expect(links()).toEqual([]);
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion(), playerQuestion({ ...other, choice: 0 })] }));
    expect(links()).toEqual([["Mes réponses", "#/p/ABC123"]]);
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion(), playerQuestion({ ...other, choice: 0, revealed: true, result: { counts: [1, 0, 0], correct: 0, outcome: "won" } })] }));
    expect(links()).toEqual([["Mes réponses", "#/p/ABC123"]]);
  });

  it("le lien « Mes réponses » apparaît dès que la réponse est enregistrée, sans recharger", () => {
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion()] }));
    expect(links()).toEqual([]);
    connection.emitView(playerView({ navigation: false, questions: [playerQuestion({ choice: 0 })] }));
    expect(links()).toEqual([["Mes réponses", "#/p/ABC123"]]);
  });

  it("ne propose pas « Question suivante » avant d'avoir répondu, mais « Passer la question »", () => {
    connection.emitView(playerView({ questions: [playerQuestion(), playerQuestion({ id: "q2abcdef" })] }));
    expect(links()).toEqual([["Passer la question", "#/q/ABC123/q2abcdef"], ["Toutes les questions", "#/p/ABC123"]]);
  });

  it("passer la question mène à la suivante sans réponse, en repartant du début après la dernière, en sautant fermées et répondues", () => {
    const view = (...questions: ReturnType<typeof playerQuestion>[]) => playerView({ questions });
    const others = [playerQuestion({ id: "q0abcdef" }), playerQuestion({ id: "q2abcdef", choice: 0 }), playerQuestion({ id: "q3abcdef", closed: true }), playerQuestion({ id: "q4abcdef" })];
    connection.emitView(view(others[0], playerQuestion(), ...others.slice(1)));
    expect(links()[0]).toEqual(["Passer la question", "#/q/ABC123/q4abcdef"]);
    connection.emitView(view(...others, playerQuestion()));
    expect(links()[0]).toEqual(["Passer la question", "#/q/ABC123/q0abcdef"]);
  });

  it("n'offre pas de passer la question quand il n'y en a pas d'autre à faire", () => {
    connection.emitView(playerView({ questions: [playerQuestion(), playerQuestion({ id: "q2abcdef", choice: 0 })] }));
    expect(links()).toEqual([["Toutes les questions", "#/p/ABC123"]]);
  });

  it("navigation coupée : passer la question la met de côté, et on peut la reprendre", () => {
    connection.emitView(playerView({ navigation: false }));
    const button = (label: string) => Array.from(root.querySelectorAll<HTMLButtonElement>(".page-body button")).find((b) => b.textContent === label)!;
    button("Passer la question").click();
    expect(root.querySelector(".page-body form")).toBeNull();
    expect(text()).toContain("Question passée");
    expect(text()).toContain("Tu pourras y répondre plus tard : scanne de nouveau son code.");
    expect(document.getElementById("status")!.textContent).toBe("Question passée. Tu pourras y répondre plus tard.");
    expect(document.getElementById("status")!.classList.contains("quiet")).toBe(true);
    button("Répondre maintenant").click();
    expect(root.querySelector(".page-body form")).not.toBeNull();
    expect(document.activeElement).toBe(root.querySelector("input[type=radio]"));
    expect(connection.send).not.toHaveBeenCalled();
  });

  it("dit où on en est dans la partie", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ id: "q0abcdef", choice: 0 }), playerQuestion(), playerQuestion({ id: "q2abcdef" })] }));
    expect(root.querySelector(".page-body > .hint")!.textContent).toBe("Question 2 sur 3 · Rallye");
  });

  it("garde la sélection quand un autre joueur répond", () => {
    connection.emitView(playerView());
    const radios = root.querySelectorAll<HTMLInputElement>("input[type=radio]");
    radios[1].checked = true;
    connection.emitView(playerView({ questions: [playerQuestion({ agree: null })] }));
    expect(root.querySelectorAll<HTMLInputElement>("input[type=radio]")[1].checked).toBe(true);
  });

  it("dit que les réponses sont fermées", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ closed: true })] }));
    expect(text()).toContain("Les réponses à cette question sont fermées.");
    expect(root.querySelector(".page-body form")).toBeNull();
  });
});

describe("après ma réponse", () => {
  const changeButton = () => Array.from(root.querySelectorAll<HTMLButtonElement>(".ticket button")).find((b) => b.textContent === "Changer ma réponse");
  const submit = () => root.querySelector(".page-body form")!.dispatchEvent(new Event("submit", { cancelable: true }));

  it("permet de changer sa réponse tant que la question est ouverte", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    changeButton()!.click();
    expect(root.querySelector(".ticket")).toBeNull();
    expect(root.querySelectorAll("input[type=radio]")).toHaveLength(3);
    expect(document.activeElement).toBe(root.querySelector("input[type=radio]"));
    root.querySelectorAll<HTMLInputElement>("input[type=radio]")[2].checked = true;
    submit();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "answer", playerId: currentProfile()!.id, questionId: "q1abcd9z", choice: 2 });
  });

  it("revient au billet, sans rien envoyer, si on repropose la même réponse", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    changeButton()!.click();
    root.querySelectorAll<HTMLInputElement>("input[type=radio]")[0].checked = true;
    submit();
    expect(connection.send).not.toHaveBeenCalled();
    expect(root.querySelector(".ticket")).not.toBeNull();
    expect(root.querySelector(".page-body form")).toBeNull();
  });

  it("revient au billet quand on garde sa réponse", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    changeButton()!.click();
    Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Garder ma réponse")!.click();
    expect(root.querySelector(".ticket")).not.toBeNull();
    expect(root.querySelector(".page-body form")).toBeNull();
  });

  it("invite à scanner un autre code tant qu'il reste une question à faire", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 }), playerQuestion({ id: "q2abcd9z" })] }));
    expect(text()).toContain("Scanne un autre code pour continuer.");
    expect(text()).not.toContain("C'était la dernière");
  });

  it("ne propose plus de changer une fois la question fermée", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, closed: true })] }));
    expect(root.querySelector(".ticket")).not.toBeNull();
    expect(changeButton()).toBeUndefined();
  });

  it("rappelle ma réponse, le « comme toi » et le report du résultat", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1, agree: { count: 3, total: 8 } })] }));
    expect(root.querySelector(".verdict")!.textContent).toBe("Ta réponse : Un chien");
    expect(text()).toContain("38 % des joueurs ont répondu comme toi (3 sur 8, tu comptes dedans).");
    expect(root.querySelector(".stamp")!.textContent).toBe("Réponse enregistrée");
    expect(text()).toContain("C'était la dernière : rendez-vous quand l'organisateur montrera les résultats.");
    expect(text()).toContain("Tu as répondu à 1 question sur 1.");
    expect(text()).not.toContain("Scanne un autre code");
    expect(root.querySelector(".notify button")!.textContent).toBe("Me prévenir des résultats");
    expect(root.querySelector(".page-body form")).toBeNull();
  });

  it("tente d'activer les notifications au clic : le navigateur de test n'en sait pas faire", async () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    root.querySelector<HTMLButtonElement>(".notify button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("status")!.textContent).toContain("Ce navigateur ne permet pas les notifications");
  });

  it("ne parle pas de comparaison tant qu'il n'y a pas de quoi comparer", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, agree: null })] }));
    expect(text()).not.toContain("comme toi");
    expect(text()).not.toContain("Pas encore assez");
  });

  it("compte les questions déjà répondues, au pluriel", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 }), playerQuestion({ id: "q2abcdef", choice: 1 }), playerQuestion({ id: "q3abcdef" })] }));
    expect(text()).toContain("Tu as répondu à 2 questions sur 3.");
  });

  it("met à jour le pourcentage quand d'autres répondent", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, agree: null })] }));
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, agree: { count: 2, total: 2 } })] }));
    expect(text()).toContain("100 % des joueurs");
  });
});

describe("après le dévoilement", () => {
  const won = { counts: [1, 3, 0], correct: 1, outcome: "won" as const };
  const result = { ...won, outcome: "missed" as const };

  it("félicite une bonne réponse et montre la répartition", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 1, result: won })] }));
    expect(root.querySelector(".stamp-big")!.textContent).toBe("Bonne réponse");
    expect(root.querySelector(".stamp-big")!.className).toBe("stamp stamp-big stamp-won");
    expect(root.querySelector(".verdict")).toBeNull();
    const items = Array.from(root.querySelectorAll(".results li"));
    expect(items).toHaveLength(3);
    expect(items[1].className).toBe("result is-correct is-mine");
    expect(items[1].textContent).toContain("3 (75 %)");
  });

  it("dit la bonne réponse après une erreur", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 0, result })] }));
    expect(root.querySelector(".stamp-big")!.textContent).toBe("Raté");
    expect(root.querySelector(".stamp-big")!.className).toBe("stamp stamp-big stamp-missed");
    expect(root.querySelector(".verdict")!.textContent).toBe("Pas cette fois : c'était « Un chien ».");
    expect(root.querySelector(".is-mine")!.textContent).toContain("Un chat");
  });

  it("remercie pour un sondage", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ kind: "poll", revealed: true, closed: true, choice: 2, result: { counts: [1, 1, 2], correct: null, outcome: "poll" } })] }));
    expect(root.querySelector(".stamp")!.textContent).toBe("Merci d'avoir répondu");
    expect(root.querySelector(".stamp-big")).toBeNull();
    expect(root.querySelector(".verdict")).toBeNull();
    expect(root.querySelector(".is-correct")).toBeNull();
  });

  it("ne donne pas un tampon de victoire à un sondage sans réponse", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ kind: "poll", revealed: true, closed: true, choice: null, result: { counts: [1, 0, 0], correct: null, outcome: "none" } })] }));
    expect(root.querySelector(".stamp")!.className).toBe("stamp");
  });

  it("propose la question suivante après un résultat et sur une question fermée", () => {
    const next = playerQuestion({ id: "q2abcdef" });
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 0, result }), next] }));
    expect(links()[0]).toEqual(["Question suivante", "#/q/ABC123/q2abcdef"]);
    connection.emitView(playerView({ questions: [playerQuestion({ closed: true }), next] }));
    expect(links()[0]).toEqual(["Question suivante", "#/q/ABC123/q2abcdef"]);
  });

  it("dit qu'on n'a pas répondu", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: null, result: { ...won, outcome: "none" } })] }));
    expect(root.querySelector(".stamp")!.textContent).toBe("Pas de réponse");
    expect(root.querySelector(".stamp-big")).toBeNull();
    expect(root.querySelector(".verdict")).toBeNull();
    expect(root.querySelector(".is-mine")).toBeNull();
  });
});

describe("bandeau de résultat dévoilé", () => {
  const revealedOther = (id: string, text: string) => playerQuestion({ id, text, revealed: true, closed: true, choice: 0, result: { counts: [1, 0, 0], correct: 0, outcome: "won" } });
  const banner = () => root.querySelector(".banner");

  it("n'affiche rien quand aucun autre résultat n'est dévoilé", () => {
    connection.emitView(playerView());
    expect(banner()).toBeNull();
    expect(root.querySelector(".banner-slot")!.childElementCount).toBe(0);
  });

  it("signale un autre résultat dévoilé, avec le lien pour le voir", () => {
    connection.emitView(playerView({ questions: [playerQuestion(), revealedOther("q2abcdef", "Autre ?")] }));
    expect(banner()!.textContent).toBe("Résultat dévoiléAutre\u202f?");
    expect(banner()!.tagName).toBe("A");
    expect(banner()!.getAttribute("href")).toBe("#/q/ABC123/q2abcdef");
    expect(banner()!.querySelector("strong")!.className).toBe("stamp stamp-small");
  });

  it("regroupe plusieurs résultats et renvoie à la liste", () => {
    connection.emitView(playerView({ questions: [playerQuestion(), revealedOther("q2abcdef", "A ?"), revealedOther("q3abcdef", "B ?")] }));
    expect(banner()!.textContent).toBe("2 résultats dévoilésVoir la liste");
    expect(banner()!.getAttribute("href")).toBe("#/p/ABC123");
    expect(banner()!.querySelector("strong")!.className).toBe("stamp stamp-small");
  });

  it("apparaît sans effacer la réponse en cours de choix", () => {
    connection.emitView(playerView());
    root.querySelectorAll<HTMLInputElement>("input[type=radio]")[1].checked = true;
    connection.emitView(playerView({ questions: [playerQuestion(), revealedOther("q2abcdef", "Autre ?")] }));
    expect(banner()).not.toBeNull();
    expect(root.querySelectorAll<HTMLInputElement>("input[type=radio]")[1].checked).toBe(true);
  });

  it("disparaît une fois ce résultat regardé, et ne signale pas la question affichée", () => {
    connection.emitView(playerView({ questions: [revealedOther("q1abcd9z", "Celle-ci ?")] }));
    expect(banner()).toBeNull();
    expect(seenResults("ABC123")).toEqual(["q1abcd9z"]);
    connection.emitView(playerView({ questions: [playerQuestion({ id: "q1abcd9z" }), revealedOther("q2abcdef", "Autre ?")] }));
    expect(banner()).not.toBeNull();
    localStorage.setItem("dq:seen:ABC123", '["q2abcdef"]');
    connection.emitView(playerView({ questions: [playerQuestion({ id: "q1abcd9z" }), revealedOther("q2abcdef", "Autre ?"), playerQuestion({ id: "q9abcdef" })] }));
    expect(banner()).toBeNull();
  });
});

describe("navigation", () => {
  it("propose la prochaine question ouverte sans réponse, et le retour à la liste", () => {
    connection.emitView(
      playerView({
        questions: [
          playerQuestion({ choice: 0 }),
          playerQuestion({ id: "q2closed1", closed: true }),
          playerQuestion({ id: "q3answer1", choice: 1 }),
          playerQuestion({ id: "q4openabc" }),
        ],
      }),
    );
    expect(links()).toEqual([
      ["Question suivante", "#/q/ABC123/q4openabc"],
      ["Toutes les questions", "#/p/ABC123"],
    ]);
  });

  it("met à jour le lien quand la suivante change", () => {
    const questions = (nextId: string) => [playerQuestion({ choice: 0 }), playerQuestion({ id: nextId })];
    connection.emitView(playerView({ questions: questions("q2abcdef") }));
    connection.emitView(playerView({ questions: questions("q3abcdef") }));
    expect(links()[0]).toEqual(["Question suivante", "#/q/ABC123/q3abcdef"]);
  });

  it("ne propose pas de suite s'il n'y en a pas", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    expect(links()).toEqual([["Toutes les questions", "#/p/ABC123"]]);
  });
});

describe("nextQuestion", () => {
  it("ignore la question courante, les répondues et les closes", () => {
    const view = playerView({ questions: [playerQuestion({ id: "a" }), playerQuestion({ id: "b", choice: 0 }), playerQuestion({ id: "c", closed: true }), playerQuestion({ id: "d" })] });
    expect(nextQuestion(view, "a")?.id).toBe("d");
    expect(nextQuestion(view, "d")?.id).toBe("a");
    expect(nextQuestion(view, "")?.id).toBe("a");
    expect(nextQuestion(playerView({ questions: [] }), "a")).toBeUndefined();
  });
});

describe("structure", () => {
  const html = () => root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N");
  it("a une structure exacte quand on passe une question sans navigation, ou qu'on change sa réponse", () => {
    const button = (label: string) => Array.from(root.querySelectorAll<HTMLButtonElement>(".page-body button")).find((b) => b.textContent === label)!;
    connection.emitView(playerView({ navigation: false }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 1 · Rallye</p><div><form novalidate=""><fieldset class="choices"><legend class="visually-hidden">Choisis ta réponse</legend><label class="choice"><input type="radio" name="choice" value="0" required=""><span>Un chat</span></label><label class="choice"><input type="radio" name="choice" value="1" required=""><span>Un chien</span></label><label class="choice"><input type="radio" name="choice" value="2" required=""><span>Un lapin</span></label></fieldset><p class="error" role="alert"></p><button type="submit" class="btn primary">Valider ma réponse</button><p class="hint">Tu pourras la changer tant que la question est ouverte. Le résultat sera dévoilé plus tard par l'organisateur.</p></form><p class="nav-links"><button type="button" class="btn">Passer la question</button></p></div></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    button("Passer la question").click();
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 1 · Rallye</p><div class="skipped"><p class="stamp">Question passée</p><p>Tu pourras y répondre plus tard : scanne de nouveau son code.</p><p><button type="button" class="btn">Répondre maintenant</button></p></div></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1 })] }));
    button("Changer ma réponse").click();
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 1 · Rallye</p><div><form novalidate=""><fieldset class="choices"><legend class="visually-hidden">Choisis ta réponse</legend><label class="choice"><input type="radio" name="choice" value="0" required=""><span>Un chat</span></label><label class="choice"><input type="radio" name="choice" value="1" required=""><span>Un chien</span></label><label class="choice"><input type="radio" name="choice" value="2" required=""><span>Un lapin</span></label></fieldset><p class="error" role="alert"></p><button type="submit" class="btn primary">Valider ma réponse</button><p class="hint">Tu pourras la changer tant que la question est ouverte. Le résultat sera dévoilé plus tard par l'organisateur.</p></form><p><button type="button" class="link-button">Garder ma réponse</button></p></div><div class="notify"><button type="button" class="btn">Me prévenir des résultats</button><p class="hint">Les notifications ne concernent que cette partie.</p></div><p class="nav-links"><a class="btn" href="#/p/ABC123">Toutes les questions</a></p></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
  });

  it("a une structure exacte à chaque étape", () => {
    const other = playerQuestion({ id: "q2abcd9z", text: "Autre" });
    connection.emitView(playerView({ started: false, questions: [] }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1>Rallye</h1><p>La partie n'a pas encore commencé. Cette page se mettra à jour toute seule.</p><a href="#/p/ABC123">Voir la partie</a></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [other] }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1>Question introuvable</h1><p>Cette question n'existe pas dans cette partie.</p><a href="#/p/ABC123">Voir toutes les questions</a></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion(), other] }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 2 · Rallye</p><form novalidate=""><fieldset class="choices"><legend class="visually-hidden">Choisis ta réponse</legend><label class="choice"><input type="radio" name="choice" value="0" required=""><span>Un chat</span></label><label class="choice"><input type="radio" name="choice" value="1" required=""><span>Un chien</span></label><label class="choice"><input type="radio" name="choice" value="2" required=""><span>Un lapin</span></label></fieldset><p class="error" role="alert"></p><button type="submit" class="btn primary">Valider ma réponse</button><p class="hint">Tu pourras la changer tant que la question est ouverte. Le résultat sera dévoilé plus tard par l'organisateur.</p></form><p class="nav-links"><a class="btn" href="#/q/ABC123/q2abcd9z">Passer la question</a></p><p class="nav-links"><a class="btn" href="#/p/ABC123">Toutes les questions</a></p></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ closed: true })] }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 1 · Rallye</p><p>Les réponses à cette question sont fermées.</p><p class="nav-links"><a class="btn" href="#/p/ABC123">Toutes les questions</a></p></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1, agree: { count: 1, total: 2 } }), other] }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 2 · Rallye</p><section class="ticket"><p class="stamp">Réponse enregistrée</p><p class="verdict">Ta réponse : Un chien</p><p>50 % des joueurs ont répondu comme toi (1 sur 2, tu comptes dedans).</p><p>Scanne un autre code pour continuer.</p><p class="hint">Tu as répondu à 1 question sur 2.</p><p><button type="button" class="link-button">Changer ma réponse</button></p></section><div class="notify"><button type="button" class="btn">Me prévenir des résultats</button><p class="hint">Les notifications ne concernent que cette partie.</p></div><p class="nav-links"><a href="#/q/ABC123/q2abcd9z">Question suivante</a><a class="btn" href="#/p/ABC123">Toutes les questions</a></p></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1, revealed: true, closed: true, result: { counts: [1, 1, 0], correct: 1, outcome: "won" } })] }));
    expect(html()).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1 class="question-title">Que voit-on ?</h1><p class="hint">Question 1 sur 1 · Rallye</p><p class="stamp stamp-big stamp-won">Bonne réponse</p><ul class="results has-correct"><li class="result"><span class="result-label">Un chat</span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:50%"></span></span><span class="result-count">1 (50 %)</span></li><li class="result is-correct is-mine"><span class="result-label">Un chien</span><span class="result-tags"><span class="badge">✓ Bonne réponse</span><span class="badge">Ta réponse</span></span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:50%"></span></span><span class="result-count">1 (50 %)</span></li><li class="result"><span class="result-label">Un lapin</span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:0%"></span></span><span class="result-count">0 (0 %)</span></li></ul><p class="nav-links"><a class="btn" href="#/p/ABC123">Toutes les questions</a></p></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
  });

  it("prend le titre de la page et la clé de rendu sur sa propre question", () => {
    const other = playerQuestion({ id: "q2abcd9z", text: "Autre" });
    connection.emitView(playerView({ questions: [other, playerQuestion()] }));
    expect(document.title).toBe("Que voit-on ? · DevineQuoi");
    const heading = root.querySelector("h1");
    connection.emitView(playerView({ questions: [{ ...other, text: "Autre texte" }, playerQuestion()] }));
    expect(root.querySelector("h1")).toBe(heading);
  });
});

describe("réponses mélangées", () => {
  const KEY = "dq:order:ABC123:q1abcd9z";
  const shuffled = (over = {}) => playerView({ questions: [playerQuestion({ shuffle: true, ...over })] });

  it("montre les réponses dans l'ordre retenu sur l'appareil, avec leurs indices d'origine", () => {
    localStorage.setItem(KEY, "[2,0,1]");
    connection.emitView(shuffled());
    const radios = Array.from(root.querySelectorAll<HTMLInputElement>("input[type=radio]"));
    expect(radios.map((r) => r.value)).toEqual(["2", "0", "1"]);
    expect(Array.from(root.querySelectorAll("label.choice")).map((l) => l.textContent)).toEqual(["Un lapin", "Un chat", "Un chien"]);
  });

  it("envoie l'indice d'origine de la réponse choisie, pas sa position", () => {
    vi.useFakeTimers();
    localStorage.setItem(KEY, "[2,0,1]");
    connection.emitView(shuffled());
    root.querySelectorAll<HTMLInputElement>("input[type=radio]")[0].checked = true;
    root.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "answer", playerId: currentProfile()!.id, questionId: "q1abcd9z", choice: 2 });
  });

  it("tire un ordre au premier affichage et le garde ensuite", () => {
    connection.emitView(shuffled());
    const stored = JSON.parse(localStorage.getItem(KEY)!) as number[];
    expect([...stored].sort()).toEqual([0, 1, 2]);
    expect(Array.from(root.querySelectorAll<HTMLInputElement>("input[type=radio]")).map((r) => Number(r.value))).toEqual(stored);
  });

  it("garde le même ordre dans le résultat dévoilé", () => {
    localStorage.setItem(KEY, "[1,2,0]");
    connection.emitView(shuffled({ choice: 0, revealed: true, closed: true, result: { counts: [1, 3, 0], correct: 1 } }));
    expect(Array.from(root.querySelectorAll(".result-label")).map((l) => l.textContent)).toEqual(["Un chien", "Un lapin", "Un chat"]);
    expect(Array.from(root.querySelectorAll(".result-count")).map((c) => c.textContent)).toEqual(["3 (75 %)", "0 (0 %)", "1 (25 %)"]);
  });

  it("garde l'ordre de l'organisateur sans l'option, sans rien écrire", () => {
    connection.emitView(playerView());
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(Array.from(root.querySelectorAll("label.choice")).map((l) => l.textContent)).toEqual(["Un chat", "Un chien", "Un lapin"]);
  });
});


describe("mise en forme", () => {
  it("met en forme la question et les réponses, sans les signes dans le titre de l'onglet", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ text: "Que voit-on **ici** ?", answers: ["Un *chat*", "Un __chien__", "Un ~~lapin~~"] })] }));
    expect(root.querySelector("h1 strong")!.textContent).toBe("ici");
    expect(Array.from(root.querySelectorAll("label.choice span")).map((span) => span.innerHTML)).toEqual(["Un <em>chat</em>", "Un <u>chien</u>", "Un <s>lapin</s>"]);
    expect(document.title).toBe(`Que voit-on ici${"\u202f"}? · DevineQuoi`.replace("\u202f", " "));
  });
});
