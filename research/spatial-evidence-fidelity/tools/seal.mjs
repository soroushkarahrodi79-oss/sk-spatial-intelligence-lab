#!/usr/bin/env node
// Sellado de casos privados por compromiso SHA-256 (docs/04-privacidad-sellado.md).
//
//   node tools/seal.mjs commit <carpeta-privada> <manifiesto-publico.json> <sales-privadas.json>
//   node tools/seal.mjs verify <carpeta-privada> <manifiesto-publico.json> <sales-privadas.json>
//
// commit: para cada archivo de la carpeta privada genera una sal aleatoria de 32 bytes y calcula
//   compromiso = SHA-256(sal || bytes del archivo). El manifiesto público solo lleva un índice
//   opaco (S001, S002...) y el compromiso: ni nombres de archivo, ni preguntas, ni referencias.
//   Las sales y la correspondencia índice→archivo van a un archivo privado.
// verify: recalcula y compara. Sirve para la revelación posterior.
//
// Por seguridad se niega a trabajar si la carpeta privada o el archivo de sales están dentro de
// este repositorio: los casos privados no deben poder acabar en un commit por descuido.

import { createHash, randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

export function commitment(salt, bytes) {
  return createHash("sha256").update(salt).update(bytes).digest("hex");
}

function insideRepo(p, repo = REPO) {
  const real = existsSync(p) ? realpathSync(p) : path.resolve(p);
  const rel = path.relative(realpathSync(repo), real);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      const full = path.join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(full);
    }
  };
  walk(dir);
  return out;
}

export function sealDirectory(privateDir, { repo = REPO, created = new Date().toISOString(), random = randomBytes } = {}) {
  if (insideRepo(privateDir, repo)) throw new Error("la carpeta privada está dentro del repositorio: muévela fuera antes de sellar");
  const files = listFiles(privateDir);
  if (!files.length) throw new Error("la carpeta privada está vacía");
  const entries = [];
  const secrets = [];
  files.forEach((file, i) => {
    const id = `S${String(i + 1).padStart(3, "0")}`;
    const salt = random(32);
    entries.push({ id, sha256Commitment: commitment(salt, readFileSync(file)) });
    secrets.push({ id, file: path.relative(privateDir, file), saltHex: salt.toString("hex") });
  });
  const manifest = {
    scheme: "SHA-256(salt32 || file bytes), one entry per private file, opaque ids",
    created,
    count: entries.length,
    entries,
    note: "Compromiso previo a la ejecución. No contiene preguntas, referencias ni claves de cegamiento.",
  };
  return { manifest, secrets: { created, privateFiles: secrets } };
}

export function verifySeal(privateDir, manifest, secrets) {
  const byId = new Map(manifest.entries.map((e) => [e.id, e.sha256Commitment]));
  const problems = [];
  for (const s of secrets.privateFiles) {
    const file = path.join(privateDir, s.file);
    if (!existsSync(file)) {
      problems.push({ id: s.id, problem: "MISSING_FILE" });
      continue;
    }
    if (commitment(Buffer.from(s.saltHex, "hex"), readFileSync(file)) !== byId.get(s.id)) problems.push({ id: s.id, problem: "COMMITMENT_MISMATCH" });
  }
  if (secrets.privateFiles.length !== manifest.entries.length) problems.push({ problem: "COUNT_MISMATCH" });
  return { ok: problems.length === 0, problems };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [mode, privateDir, manifestPath, secretsPath] = process.argv.slice(2);
  if (!["commit", "verify"].includes(mode) || !privateDir || !manifestPath || !secretsPath) {
    console.error("uso: seal.mjs commit|verify <carpeta-privada> <manifiesto-publico.json> <sales-privadas.json>");
    process.exit(2);
  }
  if (insideRepo(secretsPath)) {
    console.error("el archivo de sales no puede estar dentro del repositorio");
    process.exit(2);
  }
  if (mode === "commit") {
    const { manifest, secrets } = sealDirectory(privateDir);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(secretsPath, JSON.stringify(secrets, null, 2) + "\n", { mode: 0o600 });
    console.log(`sellados ${manifest.count} archivos; manifiesto: ${manifestPath}`);
  } else {
    const res = verifySeal(privateDir, JSON.parse(readFileSync(manifestPath, "utf8")), JSON.parse(readFileSync(secretsPath, "utf8")));
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  }
}
