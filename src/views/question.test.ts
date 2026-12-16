// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addProfile, currentProfile } from "../lib/profiles";
import { fakeConnection } from "../test/fakeConnection";
import { playerQuestion, playerView } from "../test/factories";
import { mountQuestion, nextQuestion } from "./question";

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
  it("propose les réponses, sans en présélectionner, et prévient que c'est définitif", () => {
    connection.emitView(playerView());
    expect(root.querySelector(".kicker")!.textContent).toBe("Rallye");
    expect(root.querySelector("h1")!.textContent).toBe("Que voit-on ?");
    expect(document.title).toBe("Que voit-on ? · DevineQuoi");
    const radios = Array.from(root.querySelectorAll<HTMLInputElement>("input[type=radio]"));
    expect(radios.map((r) => r.value)).toEqual(["0", "1", "2"]);
    expect(radios.every((r) => r.name === "choice" && r.required && !r.checked)).toBe(true);
    expect(Array.from(root.querySelectorAll("label.choice")).map((l) => l.textContent)).toEqual(["Un chat", "Un chien", "Un lapin"]);
    expect(root.querySelector("legend")!.textContent).toBe("Choisis ta réponse");
    expect(root.querySelector("form button")!.textContent).toBe("Valider ma réponse");
    expect(root.querySelector("form .hint")!.textContent).toBe("Tu ne pourras plus la changer.");
  });

  it("envoie la réponse choisie et bloque le bouton en attendant le serveur", () => {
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

  it("garde la sélection quand un autre joueur répond", () => {
    connection.emitView(playerView());
    const radios = root.querySelectorAll<HTMLInputElement>("input[type=radio]");
    radios[1].checked = true;
    connection.emitView(playerView({ questions: [playerQuestion({ agree: null })] }));
    expect(root.querySelectorAll<HTMLInputElement>("input[type=radio]")[1].checked).toBe(true);
  });

  it("dit que les réponses sont closes", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ closed: true })] }));
    expect(text()).toContain("Les réponses à cette question sont closes.");
    expect(root.querySelector(".page-body form")).toBeNull();
  });
});

describe("après ma réponse", () => {
  it("rappelle ma réponse, le « comme toi » et le report du résultat", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1, agree: { count: 3, total: 8 } })] }));
    expect(root.querySelector(".verdict")!.textContent).toBe("Ta réponse : Un chien");
    expect(text()).toContain("38 % des joueurs ont répondu comme toi (3 sur 8, toi compris).");
    expect(text()).toContain("Le résultat sera dévoilé plus tard par l'organisateur.");
    expect(root.querySelector(".notify button")!.textContent).toBe("Me prévenir des résultats");
    expect(root.querySelector(".page-body form")).toBeNull();
  });

  it("tente d'activer les notifications au clic : le navigateur de test n'en sait pas faire", async () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    root.querySelector<HTMLButtonElement>(".notify button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("status")!.textContent).toContain("Ce navigateur ne permet pas les notifications");
  });

  it("dit qu'il n'y a pas encore de quoi comparer", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, agree: null })] }));
    expect(text()).toContain("Pas encore assez de réponses pour comparer.");
  });

  it("met à jour le pourcentage quand d'autres répondent", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, agree: null })] }));
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0, agree: { count: 2, total: 2 } })] }));
    expect(text()).toContain("100 % des joueurs");
  });
});

describe("après le dévoilement", () => {
  const result = { counts: [1, 3, 0], correct: 1 };

  it("félicite une bonne réponse et montre la répartition", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 1, result })] }));
    expect(root.querySelector(".verdict")!.textContent).toBe("Bonne réponse !");
    const items = Array.from(root.querySelectorAll(".results li"));
    expect(items).toHaveLength(3);
    expect(items[1].className).toBe("result is-correct is-mine");
    expect(items[1].textContent).toContain("3 (75 %)");
  });

  it("dit la bonne réponse après une erreur", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 0, result })] }));
    expect(root.querySelector(".verdict")!.textContent).toBe("Raté : la bonne réponse était « Un chien ».");
    expect(root.querySelector(".is-mine")!.textContent).toContain("Un chat");
  });

  it("remercie pour un sondage", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ kind: "poll", revealed: true, closed: true, choice: 2, result: { counts: [1, 1, 2], correct: null } })] }));
    expect(root.querySelector(".verdict")!.textContent).toBe("Merci d'avoir répondu !");
    expect(root.querySelector(".is-correct")).toBeNull();
  });

  it("dit qu'on n'a pas répondu", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: null, result })] }));
    expect(root.querySelector(".verdict")!.textContent).toBe("Tu n'as pas répondu à cette question.");
    expect(root.querySelector(".is-mine")).toBeNull();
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
  it("a une structure exacte à chaque étape", () => {
    const other = playerQuestion({ id: "q2abcd9z", text: "Autre" });
    connection.emitView(playerView({ started: false, questions: [] }));
    expect(html()).toMatchInlineSnapshot(`"<div class="page-body"><h1>Rallye</h1><p>La partie n'a pas encore commencé. Cette page se mettra à jour toute seule.</p><a href="#/p/ABC123">Voir la partie</a></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [other] }));
    expect(html()).toMatchInlineSnapshot(`"<div class="page-body"><h1>Question introuvable</h1><p>Cette question n'existe pas dans cette partie.</p><a href="#/p/ABC123">Voir toutes les questions</a></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion(), other] }));
    expect(html()).toMatchInlineSnapshot(`"<div class="page-body"><p class="kicker">Rallye</p><h1>Que voit-on ?</h1><form><fieldset><legend class="visually-hidden">Choisis ta réponse</legend><label class="choice"><input type="radio" name="choice" value="0" required=""><span>Un chat</span></label><label class="choice"><input type="radio" name="choice" value="1" required=""><span>Un chien</span></label><label class="choice"><input type="radio" name="choice" value="2" required=""><span>Un lapin</span></label></fieldset><button type="submit" class="btn primary">Valider ma réponse</button><p class="hint">Tu ne pourras plus la changer.</p></form><p class="nav-links"><a class="btn primary" href="#/q/ABC123/q2abcd9z">Question suivante</a><a href="#/p/ABC123">Toutes les questions</a></p></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ closed: true })] }));
    expect(html()).toMatchInlineSnapshot(`"<div class="page-body"><p class="kicker">Rallye</p><h1>Que voit-on ?</h1><p>Les réponses à cette question sont closes.</p><p class="nav-links"><a href="#/p/ABC123">Toutes les questions</a></p></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1, agree: { count: 1, total: 2 } }), other] }));
    expect(html()).toMatchInlineSnapshot(`"<div class="page-body"><p class="kicker">Rallye</p><h1>Que voit-on ?</h1><p class="verdict">Ta réponse : Un chien</p><p>50 % des joueurs ont répondu comme toi (1 sur 2, toi compris).</p><p>Le résultat sera dévoilé plus tard par l'organisateur.</p><div class="notify"><button type="button" class="btn">Me prévenir des résultats</button><p class="hint">Les notifications ne concernent que ce jeu.</p></div><p class="nav-links"><a class="btn primary" href="#/q/ABC123/q2abcd9z">Question suivante</a><a href="#/p/ABC123">Toutes les questions</a></p></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 1, revealed: true, closed: true, result: { counts: [1, 1, 0], correct: 1 } })] }));
    expect(html()).toMatchInlineSnapshot(`"<div class="page-body"><p class="kicker">Rallye</p><h1>Que voit-on ?</h1><p class="verdict">Bonne réponse !</p><ul class="results"><li class="result"><span class="result-label">Un chat</span><span class="result-bar" style="--w:50%" aria-hidden="true"></span><span class="result-count">1 (50 %)</span></li><li class="result is-correct is-mine"><span class="result-label">Un chien</span><span class="badge">✓ Bonne réponse</span><span class="badge">Ta réponse</span><span class="result-bar" style="--w:50%" aria-hidden="true"></span><span class="result-count">1 (50 %)</span></li><li class="result"><span class="result-label">Un lapin</span><span class="result-bar" style="--w:0%" aria-hidden="true"></span><span class="result-count">0 (0 %)</span></li></ul><p class="nav-links"><a href="#/p/ABC123">Toutes les questions</a></p></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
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
