// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fakeConnection } from "../test/fakeConnection";
import { unconfirmedAlerts } from "./unconfirmedAlerts";

describe("unconfirmedAlerts", () => {
  function mount() {
    const connection = fakeConnection();
    const zone = unconfirmedAlerts(connection);
    document.body.replaceChildren(zone);
    return { connection, zone };
  }

  it("est vide tant que tout va bien", () => {
    const { zone } = mount();
    expect(zone.className).toBe("unconfirmed");
    expect(zone.children).toHaveLength(0);
  });

  it("affiche une alerte avec « Renvoyer » qui relance la demande", () => {
    const { connection, zone } = mount();
    const retry = vi.fn();
    connection.emitUnconfirmed({ key: "start", label: "Le démarrage de la partie n'a pas été enregistré.", retry });
    const alert = zone.querySelector("p")!;
    expect(alert.getAttribute("role")).toBe("alert");
    expect(alert.className).toBe("error");
    expect(alert.firstChild!.textContent).toBe("Le démarrage de la partie n'a pas été enregistré.");
    expect(alert.textContent).toBe("Le démarrage de la partie n'a pas été enregistré. Renvoyer");
    const button = alert.querySelector("button")!;
    expect(button.type).toBe("button");
    expect(button.className).toBe("btn");
    expect(button.textContent).toBe("Renvoyer");
    button.click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("une alerte par demande ; la même demande remplace son alerte", () => {
    const { connection, zone } = mount();
    connection.emitUnconfirmed({ key: "start", label: "A", retry: vi.fn() });
    connection.emitUnconfirmed({ key: "setTitle", label: "B", retry: vi.fn() });
    expect(zone.querySelectorAll("p")).toHaveLength(2);
    connection.emitUnconfirmed({ key: "start", label: "A bis", retry: vi.fn() });
    expect(Array.from(zone.querySelectorAll("p")).map((p) => p.firstChild!.textContent)).toEqual(["B", "A bis"]);
  });

  it("l'alerte tombe quand la donnée est enfin portée ; une autre clé ne la touche pas", () => {
    const { connection, zone } = mount();
    connection.emitUnconfirmed({ key: "start", label: "A", retry: vi.fn() });
    connection.emitUnconfirmed({ key: "setTitle", label: "B", retry: vi.fn() });
    connection.emitConfirmed("start");
    expect(Array.from(zone.querySelectorAll("p")).map((p) => p.firstChild!.textContent)).toEqual(["B"]);
    connection.emitConfirmed("start");
    expect(zone.querySelectorAll("p")).toHaveLength(1);
    connection.emitUnconfirmed({ key: "start", label: "A de nouveau", retry: vi.fn() });
    expect(zone.querySelectorAll("p")).toHaveLength(2);
  });

  it("la clé peut contenir un pseudo à guillemets", () => {
    const { connection, zone } = mount();
    connection.emitUnconfirmed({ key: 'kick:Léa "la bleue"', label: "A", retry: vi.fn() });
    connection.emitConfirmed('kick:Léa "la bleue"');
    expect(zone.querySelectorAll("p")).toHaveLength(0);
  });
});
