// Stub MCP server used ONLY to simulate failures of the Madrid Evidence MCP in the studio tests.
// It returns no evidence: every mode is a failure the studio must show as an error, never as data.
//   STUB_MODE=wrong-name     handshake under another server name (verification must fail)
//   STUB_MODE=not-readonly   required tools without readOnlyHint (verification must fail)
//   STUB_MODE=wrong-commit   responses declare a Lens commit other than the pinned one
//   STUB_MODE=crash          the process exits while answering a tool call
//   STUB_MODE=tool-error     every call returns isError
//   STUB_VERSION=<x.y.z>     version announced in the handshake (default 0.5.0, the version Studio v0.3 requires)
//   STUB_OMIT=<tool,tool>    tools left out of tools/list (compatibility tests)
//   STUB_CALL_LOG=<file>     append one line per tool call received (proves that no query reached the server)
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { appendFileSync } from "node:fs";
import { z } from "zod";

const mode = process.env.STUB_MODE;
const server = new McpServer({ name: mode === "wrong-name" ? "not-madrid-evidence" : "madrid-evidence", version: process.env.STUB_VERSION || "0.5.0" });
const annotations = { readOnlyHint: mode !== "not-readonly" };
const handler = async () => {
  if (process.env.STUB_CALL_LOG) appendFileSync(process.env.STUB_CALL_LOG, "call\n");
  if (mode === "crash") process.exit(3);
  if (mode === "tool-error") return { isError: true, content: [{ type: "text", text: "stub tool error" }] };
  // wrong-commit: a well-formed-looking payload carrying a fabricated count and the wrong commit.
  const payload = {
    shape: "LICENCES_IN_LENS",
    result: { kind: "EVIDENCE", value: { perFamily: { ACTIVITY_LICENCE_FAMILY: 999 } } },
    reading: { lensCommit: "0000000000000000000000000000000000000000" },
  };
  return { content: [{ type: "text", text: JSON.stringify(payload) }], structuredContent: payload };
};
const omitted = new Set((process.env.STUB_OMIT || "").split(",").filter(Boolean));
for (const name of ["ambito_at_point", "ambito_building_licences", "ambito_snapshot_at_point", "licences_in_lens", "source_provenance"]) {
  if (omitted.has(name)) continue;
  server.registerTool(name, { description: "stub", inputSchema: z.looseObject({}), annotations }, handler);
}
await server.connect(new StdioServerTransport());
