// Carga las fixtures sintéticas: sustituye cada referencia {callId, response} por la respuesta
// MCP sintética completa, para que el comprobador reciba una transcripción normal.

import { readFileSync } from "node:fs";

const read = (url) => JSON.parse(readFileSync(url, "utf8"));

export function loadSyntheticCases() {
  const { responses } = read(new URL("../fixtures/synthetic/responses.json", import.meta.url));
  const { cases } = read(new URL("../fixtures/synthetic/cases.json", import.meta.url));
  return cases.map((c) => ({
    ...c,
    transcript: {
      question: c.question,
      toolCalls: c.toolCalls.map(({ callId, response }) => {
        if (!responses[response]) throw new Error(`${c.fixtureId}: unknown synthetic response ${response}`);
        return { callId, ...structuredClone(responses[response]) };
      }),
    },
  }));
}
