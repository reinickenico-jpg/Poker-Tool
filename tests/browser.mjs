import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
await mkdir(path.join(root, "test-results"), { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ offline: true, viewport: { width: 1440, height: 1100 } });
const page = await context.newPage();
const fehler = [], netzwerk = [], ergebnisse = [];
page.on("pageerror", (e) => fehler.push(e.message));
page.on("request", (r) => { if (/^https?:/.test(r.url())) netzwerk.push(r.url()); });
async function schritt(name, fn) {
  const start = Date.now();
  try { await fn(); ergebnisse.push({ name, ok: true, dauerMs: Date.now() - start }); }
  catch (e) { ergebnisse.push({ name, ok: false, fehler: e.message }); throw e; }
}
async function fertig() { await page.locator("#arbeit").waitFor({ state: "hidden", timeout: 30000 }); }

try {
  await page.goto(pathToFileURL(path.join(root, "Poker-Labor.html")).href);
  await schritt("Offline-Start und Abschlussbestätigung", async () => {
    assert.match(await page.title(), /Poker-Labor/);
    await page.locator("#analyse-form button[type=submit]").click();
    assert.match(await page.locator("#meldung").textContent(), /abgeschlossen/);
  });
  await schritt("Equity und sichtbarer Ergebnisbalken", async () => {
    await page.locator("#analyse-beispiel").click();
    await page.locator("#samples").selectOption("1000");
    await page.locator("#analyse-form button[type=submit]").click(); await fertig();
    const text = await page.locator("#analyse-ergebnis").textContent();
    assert.match(text, /Monte-Carlo/);
    const n = Number((await page.locator(".big-number").textContent()).replace("%", "").replace(",", ".").trim());
    assert.ok(n > 78 && n < 88);
    assert.ok(await page.locator(".equity-track span").evaluate((e) => e.getBoundingClientRect().width) > 30);
    await page.screenshot({ path: path.join(root, "test-results/handanalyse.png"), fullPage: true });
  });
  await schritt("Ungültige Daten und HTML bleiben Text", async () => {
    await page.locator("#hero").fill("As As");
    await page.locator("#analyse-form button[type=submit]").click(); await fertig();
    assert.match(await page.locator("#meldung").textContent(), /mehrfach/);
    await page.locator("#hero").fill("As Ah");
    await page.locator("#gegner").fill("<img src=x onerror=alert(1)>");
    await page.locator("#analyse-form button[type=submit]").click(); await fertig();
    assert.equal(await page.locator("img").count(), 0);
    assert.match(await page.locator("#meldung").textContent(), /Range/);
  });
  const verlauf = "PokerStars Hand #123: Hold'em No Limit ($0.02/$0.05 USD)\nDealt to Hero [Kc Qd]\n*** SUMMARY ***\nBoard [2c 4d 7h 9s Tc]";
  await schritt("Abgeschlossenen Handtext importieren", async () => {
    await page.locator("#hand-datei").setInputFiles({ name: "hand.txt", mimeType: "text/plain", buffer: Buffer.from(verlauf) });
    await page.waitForFunction(() => document.getElementById("hero").value === "Kc Qd");
    await fertig();
    assert.equal(await page.locator("#hero").inputValue(), "Kc Qd");
    assert.equal(await page.locator("#board").inputValue(), "2c 4d 7h 9s Tc");
    assert.equal(await page.locator("#abgeschlossen").isChecked(), true);
  });
  await schritt("Laufenden Handtext ablehnen", async () => {
    await page.locator("#hand-datei").setInputFiles({ name: "hand.txt", mimeType: "text/plain", buffer: Buffer.from("Dealt to Hero [As Ah]") });
    await page.waitForFunction(() => document.getElementById("meldung").textContent.includes("abgeschlossene"));
    await fertig();
    assert.match(await page.locator("#meldung").textContent(), /abgeschlossene/);
    assert.equal(await page.locator("#hero").inputValue(), "Kc Qd");
  });

  await schritt("Älterer Dateiimport überschreibt weder neuen Import noch Eingabe", async () => {
    await page.evaluate(() => {
      window.originalFileText = File.prototype.text;
      File.prototype.text = async function () {
        const text = await window.originalFileText.call(this);
        if (this.name.startsWith("langsam")) await new Promise((resolve) => setTimeout(resolve, 400));
        return text;
      };
    });
    const a = { schema: "poker-labor/hand/1", abgeschlossen: true, hero: "As Ah", board: "", gegner: ["KsKh"] };
    const b = { ...a, hero: "Kc Qd" };
    await page.locator("#hand-datei").setInputFiles({ name: "langsam.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(a)) });
    await page.locator("#hand-datei").setInputFiles({ name: "neu.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(b)) });
    await page.waitForFunction(() => document.getElementById("hero").value === "Kc Qd");
    await page.waitForTimeout(550);
    assert.equal(await page.locator("#hero").inputValue(), "Kc Qd");
    await page.locator("#hand-datei").setInputFiles({ name: "langsam.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(a)) });
    await page.locator("#hero").fill("Qh Jh");
    await page.waitForTimeout(550);
    assert.equal(await page.locator("#hero").inputValue(), "Qh Jh");
    await page.evaluate(() => { File.prototype.text = window.originalFileText; delete window.originalFileText; });
  });

  await schritt("Eigenen CFR-Solver im Browser ausführen", async () => {
    await page.locator('[data-tab="solver"]').click();
    await page.locator("#solver-beispiel").click();
    await page.locator("#solver-form button[type=submit]").click(); await fertig();
    await page.locator("#knoten-auswahl").waitFor();
    assert.match(await page.locator("#solver-ergebnis").textContent(), /Best-Response/);
    assert.equal(await page.locator("#solver-ergebnis tbody tr").count(), 4);
    await page.locator("#knoten-auswahl").selectOption("3");
    assert.doesNotMatch(await page.locator("#solver-ergebnis").textContent(), /NaN|Infinity/);
    await page.screenshot({ path: path.join(root, "test-results/river-solver.png"), fullPage: true });
  });
  await schritt("Training und persistente Statistik", async () => {
    await page.locator('[data-tab="training"]').click();
    await page.locator('[data-antwort="0"]').click();
    assert.equal(await page.locator("#training-anzahl").textContent(), "1");
    assert.match(await page.locator("#training-feedback").textContent(), /Modellhäufigkeit/);
    await page.screenshot({ path: path.join(root, "test-results/training.png"), fullPage: true });
    await page.reload();
    assert.equal(await page.locator("#training-anzahl").textContent(), "1");
  });
  await schritt("Abbruch verhindert verspätetes Solver-Ergebnis", async () => {
    await page.locator('[data-tab="solver"]').click();
    await page.locator("#oop").fill("22,33,44,55,66,77,88,99,TT,JJ");
    await page.locator("#ip").fill("22,33,44,55,66,77,88,99,TT,JJ");
    await page.locator("#iterationen").selectOption("20000");
    await page.locator("#toleranz").selectOption("0.0005");
    await page.locator("#solver-form button[type=submit]").click();
    await page.locator("#abbrechen").click(); await fertig();
    assert.match(await page.locator("#meldung").textContent(), /abgebrochen/);
    await page.waitForTimeout(200);
    assert.equal(await page.locator("#knoten-auswahl").count(), 0);
  });
  await schritt("ICM und Turnierprofil speichern und laden", async () => {
    await page.locator('[data-tab="icm"]').click();
    await page.locator("#icm-form button[type=submit]").click(); await fertig();
    assert.match(await page.locator("#icm-ergebnis tbody tr").first().textContent(), /38,393/);
    await page.locator("#profil-speichern").click();
    assert.match(await page.locator("#meldung").textContent(), /gespeichert/);
    await page.locator("#stacks").fill("1\n1\n1");
    await page.locator("#profile").selectOption("");
    await page.locator("#profile").selectOption("0");
    assert.equal(await page.locator("#stacks").inputValue(), "50000\n30000\n20000");
    await page.locator("#icm-form button[type=submit]").click(); await fertig();
    await page.screenshot({ path: path.join(root, "test-results/icm.png"), fullPage: true });
  });
  await schritt("Sicherung exportieren, validieren und wiederherstellen", async () => {
    await page.locator('[data-tab="hilfe"]').click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#sicherung-export").click()]);
    assert.equal(download.suggestedFilename(), "Poker-Labor-Sicherung.json");
    const backup = { schema: "poker-labor/sicherung/1", training: { anzahl: 7, verlust: 0.07 },
      turniere: [{ name: "<b>Nur Text</b>", stacks: "10\n20", preise: "100" }] };
    await page.locator("#sicherung-import").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
    await page.waitForFunction(() => document.getElementById("meldung").textContent.includes("wiederhergestellt"));
    assert.equal(await page.locator("#training-anzahl").textContent(), "7");
    assert.equal(await page.locator("#profile option").last().textContent(), "<b>Nur Text</b>");
    assert.equal(await page.locator("#profile b").count(), 0);
    await page.locator("#sicherung-import").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"schema":"falsch"}') });
    await page.waitForFunction(() => document.getElementById("meldung").textContent.includes("nicht übernommen"));
    assert.equal(await page.locator("#training-anzahl").textContent(), "7");
  });

  await schritt("Markenlogo navigiert zur Handanalyse", async () => {
    await page.locator(".brand").click();
    await page.locator("#tab-analyse").waitFor({ state: "visible" });
    assert.equal(await page.locator("#tab-hilfe").isVisible(), false);
  });

  await schritt("Kleine Anzeige und Dunkelmodus", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.locator('[data-tab="analyse"]').click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    await page.screenshot({ path: path.join(root, "test-results/mobil-dunkel.png"), fullPage: true });
  });
  await schritt("Keine Netzwerkanfragen oder Browserfehler", async () => {
    assert.deepEqual(netzwerk, []);
    assert.deepEqual(fehler, []);
  });
} catch (e) {
  process.exitCode = 1;
  console.error(e);
  await page.screenshot({ path: path.join(root, "test-results/fehler.png"), fullPage: true }).catch(() => {});
} finally {
  await writeFile(path.join(root, "test-results/browser.json"), JSON.stringify({ ergebnisse, fehler, netzwerk }, null, 2), "utf8");
  await browser.close();
}
console.log(JSON.stringify(ergebnisse, null, 2));
