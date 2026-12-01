import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

const html = await readFile("space/index.html", "utf8");
const links = [...html.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"#]+)(?:#[^"]*)?"[^>]*>/gi)].map((match) => match[1]);
const uniqueLinks = [...new Set(links)];
assert.ok(uniqueLinks.length > 0, "No external project links were found");

const headers = { "user-agent": "SK-Spatial-Intelligence-Lab-Link-Check/0.1" };

// A 429 or any 5xx means the server is temporarily unable to answer, not that the link is broken.
// Network errors and timeouts are treated the same way. Those are retried with a growing wait;
// a 404 or any other 4xx is a real failure and is reported at once, without retry.
const RETRY_WAITS_MS = [2000, 5000, 10000];
const isTransient = (status) => status === 429 || status >= 500;
const isOk = (status) => status >= 200 && status < 300;

async function check(url) {
  let response = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15000), headers });
  if ([403, 405, 501].includes(response.status)) {
    response = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000), headers: { ...headers, range: "bytes=0-0" } });
  }
  return response.status;
}

const failures = [];
await Promise.all(uniqueLinks.map(async (url) => {
  let outcome;
  for (let attempt = 0; attempt <= RETRY_WAITS_MS.length; attempt += 1) {
    if (attempt > 0) await sleep(RETRY_WAITS_MS[attempt - 1]);
    try {
      const status = await check(url);
      outcome = { status };
      if (isOk(status) || !isTransient(status)) break;
    } catch (error) {
      outcome = { error: error.message };
    }
    if (attempt < RETRY_WAITS_MS.length) console.log(`RETRY ${outcome.status ?? outcome.error} ${url}`);
  }
  if (outcome.error) failures.push(`${url}: ${outcome.error} (after ${RETRY_WAITS_MS.length} retries)`);
  else if (!isOk(outcome.status)) failures.push(`${url}: HTTP ${outcome.status}${isTransient(outcome.status) ? ` (after ${RETRY_WAITS_MS.length} retries)` : ""}`);
  else console.log(`PASS ${outcome.status} ${url}`);
}));

assert.equal(failures.length, 0, failures.join("\n"));
console.log(`PASS all ${uniqueLinks.length} unique external links responded successfully`);
