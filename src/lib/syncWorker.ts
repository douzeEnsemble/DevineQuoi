// Le client (GitHub Pages) et le Worker (*.workers.dev) sont deux origines :
// VITE_SYNC_WORKER_URL, injectée au build (pages.yml), dit où est le Worker.
// Absente, on vise `wrangler dev` en local (npm run dev), ce qui garde le
// CORS réel dans le développement et l'e2e.
const LOCAL_WORKER = "http://127.0.0.1:8787";

const workerUrl = ((import.meta.env.VITE_SYNC_WORKER_URL as string | undefined) || LOCAL_WORKER).replace(/\/$/, "");

export function apiUrl(path: string): string {
  return `${workerUrl}${path}`;
}

export function wsUrl(path: string): string {
  return `${workerUrl.replace("http", "ws")}${path}`;
}
