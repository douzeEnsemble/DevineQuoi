import { h } from "../lib/dom";
import { listProfiles, selectProfile } from "../lib/profiles";
import type { Profile } from "../lib/profiles";
import { profileForm } from "./profileForm";

// « Changer de joueur » : un autre profil de cet appareil, ou un nouveau. Pour
// les enfants sans smartphone, qui jouent chacun sous leur nom sur le téléphone
// d'un adulte.
export function playerSwitcher(current: Profile, onSwitch: () => void, onNew: (name: string) => void): HTMLElement {
  const others = listProfiles().filter((profile) => profile.id !== current.id);
  return h(
    "details",
    { class: "switcher" },
    h("summary", {}, `Changer de joueur (tu es ${current.name})`),
    others.length > 0 &&
      h(
        "ul",
        { class: "plain-list" },
        ...others.map((profile) => {
          const button = h("button", { type: "button", class: "btn" }, `Jouer en tant que ${profile.name}`);
          button.addEventListener("click", () => {
            selectProfile(profile.id);
            onSwitch();
          });
          return h("li", {}, button);
        }),
      ),
    profileForm("Ou un nouveau joueur", "Ajouter", onNew),
  );
}
