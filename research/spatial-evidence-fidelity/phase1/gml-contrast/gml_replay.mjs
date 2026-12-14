// Replays points and ámbito codes against a real Madrid Evidence MCP server over stdio.
// Client pattern of ../t-chain.mjs. The SDK is resolved from the server's own installation.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const [server, lensRoot, inPath, outPath] = process.argv.slice(2);
const require = createRequire(pathToFileURL(server));
const load = async (m) => import(pathToFileURL(require.resolve(m)));
const { Client } = await load("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = await load("@modelcontextprotocol/sdk/client/stdio.js");
const { probes, codes } = JSON.parse(readFileSync(inPath, "utf8"));
const client = new Client({ name: "seff-gml-contrast", version: "0.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env, MADRID_LENS_ROOT: lensRoot }, stderr: "pipe" }));
let lensCommit;
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError || !r.structuredContent) throw new Error(`${name} ${JSON.stringify(args)}: ${JSON.stringify(r.content)}`);
  lensCommit = r.structuredContent.reading.lensCommit;
  return r.structuredContent.result;
};
const points = [];
for (const p of probes) {
  const r = await call("ambito_at_point", p);
  points.push(r.kind === "EVIDENCE" ? r.value.ambitoCode : `ABSTENTION:${r.reason}`);
}
const licences = [];
for (const code of codes) {
  const r = await call("ambito_building_licences", { code });
  licences.push(r.kind === "EVIDENCE" ? [r.value.outcome, r.value.building_licences, r.value.within_10m_of_boundary] : ["ABSTENTION", r.reason]);
}
writeFileSync(outPath, JSON.stringify({ serverVersion: client.getServerVersion().version, lensCommit, points, licences }));
await client.close();
