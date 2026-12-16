// Génère une paire de clés VAPID pour les notifications push.
//   node scripts/generate-vapid.mjs
// Affiche la clé publique et la clé privée (JWK) : à enregistrer comme secrets
// du Worker, jamais dans le dépôt :
//   npx wrangler secret put VAPID_PUBLIC_KEY
//   npx wrangler secret put VAPID_PRIVATE_JWK
import { webcrypto } from "node:crypto";

const { subtle } = webcrypto;
const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const raw = new Uint8Array(await subtle.exportKey("raw", pair.publicKey));
const publicKey = Buffer.from(raw).toString("base64url");
const privateJwk = await subtle.exportKey("jwk", pair.privateKey);

console.log("VAPID_PUBLIC_KEY=" + publicKey);
console.log("VAPID_PRIVATE_JWK=" + JSON.stringify(privateJwk));
