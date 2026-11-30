import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { paketBauen } from "../src/paket.mjs";
import { REGELN } from "../src/kern.mjs";
const lesen = (name) => readFile(new URL("../" + name, import.meta.url), "utf8");
const [vorlage, kern, spiel, mccfr, holdem, app, stil, version] = await Promise.all([
  lesen("src/index.template.html"), lesen("src/kern.mjs"), lesen("src/spiel.mjs"), lesen("src/mccfr.mjs"), lesen("src/holdem.mjs"), lesen("src/app.js"), lesen("src/style.css"), lesen("VERSION")
]);
const args = { vorlage, kern, spiel, mccfr, holdem, app, stil, version: version.trim(), regeln: REGELN };
test("Reproduzierbares Offline-Paket und zentrale Version", async () => {
  const html = paketBauen(args);
  assert.equal(html, await lesen("Poker-Labor.html"));
  assert.ok(html.includes("Version " + version.trim()));
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(html, /<(?:script|link)[^>]*(?:src|href)=["']https?:/);
  assert.match(html, /connect-src 'none'/);
});
test("Worker und Oberfläche sind gültiges JavaScript", () => {
  const html = paketBauen(args);
  const worker = /<script id="worker-source" type="text\/plain">([\s\S]*?)<\/script>/.exec(html)[1];
  const ui = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  new Script(worker); new Script(ui);
  assert.doesNotMatch(worker, /^export /m);
});
test("Windows-Zeilenenden ändern den reproduzierbaren HTML-Build nicht", () => {
  const windows = { ...args };
  for (const key of ["vorlage", "kern", "spiel", "mccfr", "holdem", "app", "stil"])
    windows[key] = args[key].replace(/\r?\n/g, "\r\n");
  assert.equal(paketBauen(windows), paketBauen(args));
});
test("Build lehnt Versionsinjektion ab und ersetzt Dollarzeichen unverändert", () => {
  assert.throws(() => paketBauen({ ...args, version: "0.1.0<script>" }));
  const html = paketBauen({ ...args, app: 'const a = "$&"; const b = "</script>";' });
  assert.match(html, /const a = "\$&"/);
  assert.match(html, /<\\\/script>/);
});

test("Dokumentierte Kernlimits stimmen mit den Regeln überein", async () => {
  const hilfe = await lesen("HILFE.md");
  assert.ok(hilfe.includes("2–" + REGELN.spielerMax));
  assert.ok(hilfe.includes("2–" + REGELN.icmSpielerMax));
  assert.ok(hilfe.includes("Maximal " + REGELN.multiwayRangeMax + " Kombinationen"));
  assert.ok(hilfe.includes("50.000 Samples"));
});
