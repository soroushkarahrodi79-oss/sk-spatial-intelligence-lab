// Pruebas del sellado por compromiso SHA-256 con archivos temporales fuera del repositorio.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { commitment, sealDirectory, verifySeal } from "../tools/seal.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

test("commitment = SHA-256(salt || bytes), known vector", () => {
  // SHA-256 de "abc" (FIPS 180-2): ba7816bf...f20015ad. Con sal vacía el compromiso es ese hash.
  assert.equal(commitment(Buffer.alloc(0), Buffer.from("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("seal, verify, and detect any change; the public manifest leaks no content or file name", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "seff-private-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(path.join(dir, "case-ZERO-secret-question.json"), JSON.stringify({ question: "pregunta privada" }));
  writeFileSync(path.join(dir, "blinding-key.json"), JSON.stringify({ key: "clave" }));
  const { manifest, secrets } = sealDirectory(dir, { created: "2026-12-04T00:00:00Z" });
  assert.equal(manifest.count, 2);
  const pub = JSON.stringify(manifest);
  for (const leak of ["case-ZERO", "secret-question", "pregunta privada", "blinding-key", "\"clave\"", ".json"]) assert.ok(!pub.includes(leak), leak);
  assert.equal(verifySeal(dir, manifest, secrets).ok, true);
  writeFileSync(path.join(dir, "blinding-key.json"), JSON.stringify({ key: "otra" }));
  const res = verifySeal(dir, manifest, secrets);
  assert.equal(res.ok, false);
  assert.equal(res.problems[0].problem, "COMMITMENT_MISMATCH");
});

test("refuses to seal a folder inside the repository", () => {
  assert.throws(() => sealDirectory(HERE), /dentro del repositorio/);
});

test("the same content gets different commitments with different salts", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "seff-private-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(path.join(dir, "a.txt"), "igual");
  const s1 = sealDirectory(dir).manifest.entries[0].sha256Commitment;
  const s2 = sealDirectory(dir).manifest.entries[0].sha256Commitment;
  assert.notEqual(s1, s2);
});
