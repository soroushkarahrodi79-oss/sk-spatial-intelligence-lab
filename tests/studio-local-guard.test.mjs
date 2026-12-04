// Host / Origin / Content-Type protection of the local Studio server. Uses the stub MCP: no real Lens needed.
// node:http is used instead of fetch because fetch does not let a test forge Host or Origin.
import assert from "node:assert/strict";
import { request } from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createStudio, localGuard } from "../studio/server.mjs";

const STUB = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "studio-stub-mcp.mjs");
const BODY = JSON.stringify({ lon: -3.692207, lat: 40.446612, radiusM: 500 });

function call(port, { method = "GET", url = "/api/status", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, method, path: url, headers, setHost: !("host" in headers) }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

async function withStudio(fn) {
  const studio = await createStudio({ lensRoot: "/nonexistent-lens-root-for-stub", serverPath: STUB });
  const port = await studio.listen(0);
  try {
    await fn(port, studio);
  } finally {
    await studio.close();
  }
}

test("allowed: same-origin browser requests, Host 127.0.0.1 or localhost, requests without Origin", async () => {
  await withStudio(async (port) => {
    const self = `http://127.0.0.1:${port}`;
    assert.equal((await call(port)).status, 200, "no Origin (curl, tests)");
    assert.equal((await call(port, { headers: { origin: self, "sec-fetch-site": "same-origin" } })).status, 200);
    assert.equal((await call(port, { headers: { host: `localhost:${port}`, origin: `http://localhost:${port}` } })).status, 200, "localhost spelling");
    assert.equal((await call(port, { headers: { "sec-fetch-site": "none" } })).status, 200, "address typed in the bar");
    assert.equal((await call(port, { url: "/" })).status, 200, "static page");
    const post = await call(port, { method: "POST", url: "/api/investigate", headers: { "content-type": "application/json; charset=utf-8", origin: self }, body: BODY });
    assert.notEqual(post.status, 403);
    assert.notEqual(post.status, 415);
    assert.ok([200, 503].includes(post.status), `reaches the handler (got ${post.status})`);
  });
});

test("refused: unexpected Host (DNS rebinding), on API and on static files", async () => {
  await withStudio(async (port) => {
    for (const host of ["evil.example", `evil.example:${port}`, `127.0.0.1:${port + 1}`, "127.0.0.1", `[::1]:${port}`, ""]) {
      for (const url of ["/api/status", "/"]) {
        const r = await call(port, { url, headers: { host } });
        assert.equal(r.status, 403, `${JSON.stringify(host)} ${url}`);
        assert.match(JSON.parse(r.text).error, /Host no permitido/);
      }
    }
  });
});

test("refused: foreign or null Origin on API requests, GET and POST", async () => {
  await withStudio(async (port) => {
    for (const origin of ["https://evil.example", "http://127.0.0.1:1", `http://127.0.0.1.evil.example:${port}`, `https://127.0.0.1:${port}`, "null", "http://localhost"]) {
      const get = await call(port, { headers: { origin } });
      assert.equal(get.status, 403, `GET ${origin}`);
      const post = await call(port, { method: "POST", url: "/api/ask", headers: { origin, "content-type": "application/json" }, body: "{}" });
      assert.equal(post.status, 403, `POST ${origin}`);
      assert.match(JSON.parse(post.text).error, /Origen no permitido/);
    }
  });
});

test("refused: cross-site / same-site fetch metadata from a browser", async () => {
  await withStudio(async (port) => {
    for (const site of ["cross-site", "same-site"]) assert.equal((await call(port, { headers: { "sec-fetch-site": site } })).status, 403, site);
  });
});

test("refused: POST without application/json, before the body is parsed or any MCP call is made", async () => {
  await withStudio(async (port, studio) => {
    let calls = 0;
    const original = studio.session.call.bind(studio.session);
    studio.session.call = (...a) => (calls++, original(...a));
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "application/jsonp", undefined]) {
      for (const url of ["/api/investigate", "/api/ask"]) {
        const r = await call(port, { method: "POST", url, headers: type ? { "content-type": type } : {}, body: BODY });
        assert.equal(r.status, 415, `${type} ${url}`);
      }
    }
    assert.equal(calls, 0, "no MCP call for a refused request");
  });
});

test("refused: methods other than GET and POST get no CORS preflight answer", async () => {
  await withStudio(async (port) => {
    const pre = await call(port, { method: "OPTIONS", url: "/api/ask", headers: { origin: "https://evil.example", "access-control-request-method": "POST" } });
    assert.ok([403, 405].includes(pre.status), `preflight refused (got ${pre.status})`);
    assert.equal(pre.headers["access-control-allow-origin"], undefined);
    const opt = await call(port, { method: "OPTIONS", url: "/api/ask" });
    assert.equal(opt.status, 405);
    assert.equal(opt.headers["access-control-allow-origin"], undefined, "never sends CORS headers");
    assert.equal((await call(port, { method: "PUT", url: "/api/ask", headers: { "content-type": "application/json" }, body: "{}" })).status, 405);
  });
});

test("the server still binds to 127.0.0.1 only", async () => {
  await withStudio(async (_port, studio) => {
    assert.equal(studio.server.address().address, "127.0.0.1");
  });
});

test("localGuard is a pure function of method, headers and path", () => {
  const ok = { method: "GET", headers: { host: "127.0.0.1:4317" } };
  assert.equal(localGuard(ok, 4317, "/api/status"), null);
  assert.equal(localGuard({ ...ok, headers: { host: "LOCALHOST:4317" } }, 4317, "/"), null, "host compared case-insensitively");
  assert.equal(localGuard({ method: "POST", headers: { host: "127.0.0.1:4317", "content-type": "Application/JSON" } }, 4317, "/api/ask"), null);
  assert.equal(localGuard({ method: "POST", headers: { host: "127.0.0.1:4317" } }, 4317, "/api/ask").status, 415);
  assert.equal(localGuard({ method: "DELETE", headers: { host: "127.0.0.1:4317" } }, 4317, "/").status, 405);
});
