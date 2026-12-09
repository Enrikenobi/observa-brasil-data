import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fixturePath = resolve(rootDir, "docs", "api-snapshot.fixture.json");
const port = Number(process.env.OBSERVA_MOCK_API_PORT ?? 4174);
const host = process.env.OBSERVA_MOCK_API_HOST ?? "127.0.0.1";
const snapshot = await readFile(fixturePath, "utf8");
// Formato v2 (o que o frontend usa): os mesmos arquivos que o ETL publica em public/data/v2.
const v2Dir = resolve(rootDir, "public", "data", "v2");

async function sendFile(response, path) {
  try {
    sendJson(response, 200, await readFile(path, "utf8"));
  } catch {
    sendJson(response, 404, { error: "not_found" });
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "access-control-allow-origin": "*",
    "content-type": "application/json; charset=utf-8",
  });
  response.end(typeof payload === "string" ? payload : JSON.stringify(payload));
}

const server = createServer((request, response) => {
  if (!request.url) {
    sendJson(response, 400, { error: "missing_url" });
    return;
  }

  const url = new URL(request.url, `http://${host}:${port}`);

  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "access-control-allow-headers": "accept, content-type",
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-origin": "*",
    });
    response.end();
    return;
  }

  if (request.method === "GET" && url.pathname === "/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && url.pathname === "/snapshot") {
    sendJson(response, 200, snapshot);
    return;
  }

  if (request.method === "GET" && url.pathname === "/indice.json") {
    void sendFile(response, resolve(v2Dir, "indice.json"));
    return;
  }

  const municipio = /^\/municipios\/(\d{7})\.json$/.exec(url.pathname);
  if (request.method === "GET" && municipio) {
    void sendFile(response, resolve(v2Dir, "municipios", `${municipio[1]}.json`));
    return;
  }

  sendJson(response, 404, { error: "not_found" });
});

server.listen(port, host, () => {
  console.log(`Observa mock API running at http://${host}:${port}`);
  console.log(
    `Índice v2: http://${host}:${port}/indice.json (VITE_OBSERVA_API_URL=http://${host}:${port})`,
  );
  console.log(`Snapshot v1: http://${host}:${port}/snapshot`);
});
