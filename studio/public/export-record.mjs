// Export record for Spatial Investigation Studio v0.3. Shared by the browser (download) and the tests.
//
// One JSON document per executed response (a routed question, a full investigation, or a routing abstention that
// executed nothing). It separates three layers and says so inside the file:
//   calls          the MCP call records exactly as Studio received them (no edit, no rounding, nulls kept);
//   displayed      which items Studio showed, with the pointer to the value in `calls`;
//   studioReading  Studio's own interpretive layer (abstention gloss, grouping). It is NOT observation.
// Nothing is computed from the data. Dates are the machine's clock.

import { allItems, buildReading, buildView, getPointer, mcpPointer } from "./evidence-view.mjs";

export const RECORD_SCHEMA = "sk-studio-record/1";

export const POINTER_BASE = Object.freeze({
  pointer: "RFC 6901 pointer relative to the CALL RECORD that Studio keeps per tool call: { tool, arguments, status, calledAt, structuredContent, error }. It resolves on the matching entry of `calls`.",
  mcpPointer: "The same location relative to the original MCP response (the record's `structuredContent` member); null when the pointer does not point into that response.",
});

export const NOTICES = Object.freeze([
  "Local engineering prototype. Not scientifically validated; not a legal or planning determination.",
  "`calls` holds the MCP responses exactly as received. `displayed` and `studioReading` are Studio interface layers, not observations.",
  "`exportedAt` and each `calledAt` use the clock of the machine running Studio. Data correspond to the pinned Lens commit; later editions were not checked.",
]);

// Every call record of a response, keyed as in `response.calls` (provenance entries as `provenance/<i>`).
export function callEntries(response) {
  const calls = response?.calls;
  if (!calls) return [];
  const entries = [];
  for (const [key, value] of Object.entries(calls)) {
    if (key === "provenance") (value || []).forEach((r, i) => entries.push({ key: `provenance/${i}`, record: r }));
    else if (value) entries.push({ key, record: value });
  }
  return entries;
}

export function recordKind(response) {
  if (!response.routing) return "FULL_INVESTIGATION";
  return response.routing.status === "ABSTAIN" ? "ROUTING_ABSTENTION" : "QUESTION_ANSWER";
}

const ref = (sectionId, item) => ({ section: sectionId, label: item.label, kind: item.kind, call: item.source?.call ?? null, pointer: item.source?.path ?? null, mcpPointer: item.source?.path ? mcpPointer(item.source.path) : null });

export function buildExportRecord(response, { exportedAt = new Date().toISOString(), studioVersion = response.mcp?.studioVersion ?? null } = {}) {
  const kind = recordKind(response);
  const routing = response.routing ?? null;
  const entries = callEntries(response);

  // Hashes and commit as the MCP reported them, copied by pointer from each answered call.
  const answered = entries.filter((e) => e.record.status === "OK" && e.record.structuredContent?.reading);
  const lens = {
    pinnedCommit: response.mcp?.pinnedLensCommit ?? null,
    verifiedAtStartup: answered.length ? getPointer(answered[0].record, "/structuredContent/reading/verifiedAtStartup") ?? null : null,
    perCall: answered.map((e) => ({
      call: e.key,
      tool: e.record.tool,
      lensCommit: getPointer(e.record, "/structuredContent/reading/lensCommit") ?? null,
      commitVerifiedByGit: getPointer(e.record, "/structuredContent/reading/commitVerifiedByGit") ?? null,
      supports: getPointer(e.record, "/structuredContent/reading/supports") ?? null,
    })),
  };

  let displayed = null;
  let studioReading = null;
  if (response.calls) {
    const view = buildView(response, { include: routing?.show });
    displayed = {
      sections: view.sections.map((s) => ({ id: s.id, title: s.title, scope: s.scope, status: s.status, call: s.callKey ?? null })),
      items: view.sections.flatMap((s) => [...s.items, ...(s.families || []).flatMap((f) => f.items)].map((i) => (i.source?.call ? { ...ref(s.id, i), value: i.value } : { section: s.id, label: i.label, kind: i.kind, origin: "interface", text: i.value }))),
    };
    const reading = buildReading(view, response);
    studioReading = {
      origin: "studio-interface",
      note: "Interpretive layer written by Studio. The original code and message of every abstention are kept next to the Spanish gloss.",
      abstentions: reading.notAnswered.map((n) => (n.status === "ABSTENTION"
        ? { section: n.sectionId, status: n.status, originalCode: n.code, glossEs: n.gloss, originalMessage: n.messageItem?.value ?? null, codePointer: n.codeItem?.source.path ?? null, messagePointer: n.messageItem?.source.path ?? null, call: n.codeItem?.source.call ?? null }
        : { section: n.sectionId, status: n.status, items: n.items.map((i) => (i.source?.call ? { ...ref(n.sectionId, i), value: i.value } : { label: i.label, kind: i.kind, origin: "interface", text: i.value })) })),
      coverage: reading.coverage.flatMap((g) => g.items.map((i) => ref(g.sectionId, i))),
      limits: reading.limits.flatMap((g) => g.items.map((i) => ref(g.sectionId, i))),
    };
  }

  return {
    schema: RECORD_SCHEMA,
    kind,
    exportedAt,
    generator: { name: "spatial-investigation-studio", studioVersion, routerVersion: routing?.routerVersion ?? null },
    question: routing
      ? { text: routing.question, via: routing.via, intent: routing.intent ?? null, intentLabel: routing.intentLabel ?? null, executed: Boolean(routing.executed ?? response.executed), abstention: routing.status === "ABSTAIN" ? { reason: routing.reason, message: routing.message, alternatives: routing.alternatives } : null }
      : null,
    request: response.request ?? null,
    interpretation: response.interpretation ?? null,
    mcp: response.mcp ?? null,
    queriedAt: entries.map((e) => e.record.calledAt).filter(Boolean).sort()[0] ?? null,
    lens,
    calls: response.calls ?? null,
    displayed,
    studioReading,
    pointerBase: POINTER_BASE,
    notices: NOTICES,
  };
}

export function exportFileName(record) {
  const stamp = String(record.exportedAt).replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z").replace("T", "-");
  return `sk-studio-${record.kind.toLowerCase().replace(/_/g, "-")}-${stamp}.json`;
}
