// Testa o cliente educado contra um servidor local (sem tocar em nenhuma loja).
import { createServer } from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import { PoliteClient } from "./http.mjs";

const serve = (handler) =>
  new Promise((resolve) => {
    const server = createServer(handler);
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });

test("segue o redirecionamento do robots.txt e respeita as regras", async () => {
  const { server, base } = await serve((req, res) => {
    if (req.url === "/robots.txt") { res.writeHead(301, { location: "/regras.txt" }); return res.end(); }
    if (req.url === "/regras.txt") return res.end("User-agent: *\nDisallow: /privado\n");
    res.end("<html>ok</html>");
  });
  const client = new PoliteClient({ minDelayMs: 0 });
  assert.equal((await client.get(`${base}/produto`)).text, "<html>ok</html>");
  await assert.rejects(client.get(`${base}/privado`), /Bloqueado pelo robots\.txt/);
  server.close();
});

test("robots.txt com erro 503: não coleta e diz o motivo", async () => {
  const { server, base } = await serve((req, res) => { res.writeHead(503); res.end(); });
  const client = new PoliteClient({ minDelayMs: 0 });
  await assert.rejects(client.get(`${base}/produto`), /Coleta suspensa.*HTTP 503/);
  server.close();
});

test("sem robots.txt (404): liberado", async () => {
  const { server, base } = await serve((req, res) => {
    if (req.url === "/robots.txt") { res.writeHead(404); return res.end(); }
    res.end("pagina");
  });
  assert.equal((await new PoliteClient({ minDelayMs: 0 }).get(`${base}/x`)).text, "pagina");
  server.close();
});
