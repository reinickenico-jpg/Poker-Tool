import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
await mkdir(path.join(root, "test-results"), { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.POKER_CHROMIUM || undefined });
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
    assert.match(await page.locator("#solver-ergebnis").textContent(), /Gegenstrategie/);
    assert.equal(await page.locator("#strategie-tabelle tbody tr").count(), 2);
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
    await page.locator("#solver-beispiel").click();
    await page.locator("#minimum-zusaetzlich").check();
    await page.locator("#iterationen").selectOption("20000");
    await page.locator("#toleranz").selectOption("0.0005");
    await page.locator("#solver-form button[type=submit]").click();
    await page.locator("#abbrechen").click(); await fertig();
    assert.match(await page.locator("#meldung").textContent(), /abgebrochen/);
    await page.waitForTimeout(200);
    assert.equal(await page.locator("#knoten-auswahl").count(), 0);
  });

  await schritt("Mehrere Größen, Rake und Spieler-EVs sichtbar", async () => {
    await page.locator("#solver-beispiel").click();
    await page.locator("#solver-form button[type=submit]").click(); await fertig();
    assert.equal(await page.locator("#root-ev tbody tr").count(), 3);
    assert.ok(await page.locator("#strategie-tabelle th").count() > 5);
    const rows = await page.locator("#root-ev tbody tr").allTextContents();
    assert.equal(rows.length, 3);
    const rakeText = await page.locator("#solver-ergebnis .stats > div").filter({ hasText: "Erwarteter Rake" }).locator("strong").textContent();
    assert.ok(parseFloat(rakeText.replace(",", ".")) > 0);
  });
  await schritt("River-Modell exportieren und vollständig wieder laden", async () => {
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#solver-export").click()]);
    const modelText = await readFile(await download.path(), "utf8");
    const model = JSON.parse(modelText);
    assert.equal(model.modell.spieler.length, 3); assert.equal(model.modell.rake.prozent, 5);
    await page.locator("#spielerzahl").selectOption("2");
    await page.locator("#rake-prozent").fill("0");
    await page.locator("#solver-datei").setInputFiles({ name: "river.json", mimeType: "application/json", buffer: Buffer.from(modelText) });
    await page.waitForFunction(() => document.getElementById("spielerzahl").value === "3");
    assert.equal(await page.locator("#rake-prozent").inputValue(), "5");
    assert.equal(await page.locator("#oop").inputValue(), model.modell.spieler[0].range);
    await page.locator("#solver-form button[type=submit]").click(); await fertig();
    assert.equal(await page.locator("#root-ev tbody tr").count(), 3);
  });
  await schritt("Nicht übernehmbare Solver-Optionen verändern keine Eingaben", async () => {
    const model = JSON.parse(await readFile(path.join(root, "beispiel/river-multiway.json"), "utf8"));
    model.modell.spieler[0].stack = 999;
    model.modell.chanceModus = "sampling";
    await page.locator("#solver-datei").setInputFiles({ name: "anderes-modell.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(model)) });
    await page.waitForFunction(() => document.getElementById("meldung").textContent.includes("nicht unverändert"));
    assert.equal(await page.locator("#stack-0").inputValue(), "5");
    assert.equal(await page.locator("#oop").inputValue(), "AsKd,AcQc");
  });
  await schritt("Historische beliebige Betgröße und fehlerhafte Historie", async () => {
    await page.locator("#solver-form .advanced summary").click();
    await page.locator("#river-historie").fill("bet 2.37");
    await page.locator("#solver-form button[type=submit]").click(); await fertig();
    assert.match(await page.locator("#knoten-auswahl option").first().textContent(), /2.37/);
    await page.locator("#river-historie").fill("call");
    await page.locator("#solver-form button[type=submit]").click(); await fertig();
    assert.match(await page.locator("#meldung").textContent(), /keinen Einsatz/);
  });
  await schritt("Neun bereits all-in befindliche Spieler werden abgerechnet", async () => {
    await page.locator("#solver-beispiel").click();
    await page.locator("#spielerzahl").selectOption("9");
    for (let i = 0; i < 9; i++) await page.locator("#stack-" + i).fill("0");
    await page.locator("#solver-form button[type=submit]").click(); await fertig();
    assert.equal(await page.locator("#root-ev tbody tr").count(), 9);
    assert.match(await page.locator("#solver-ergebnis").textContent(), /bereits abgeschlossen/);
    assert.equal(await page.locator("#knoten-auswahl").count(), 0);
    await page.locator("#solver-beispiel").click();
  });

  await schritt("Preflop mit getrennten 100/400/10-BB-Stacks", async () => {
    await page.locator('[data-tab="alle"]').click(); await page.locator("#alle-beispiel").click();
    await page.locator("#alle-form details summary").click();
    await page.locator("#alle-episoden").selectOption("1000"); await page.locator("#alle-samples").selectOption("64");
    await page.locator("#alle-open").fill("2.5"); await page.locator("#alle-bet").fill("50"); await page.locator("#alle-raise").fill("100");
    await page.locator("#alle-form button[type=submit]").click(); await fertig();
    assert.match(await page.locator("#alle-ergebnis").textContent(), /Preflop · BTN/);
    assert.match(await page.locator("#alle-ergebnis").textContent(), /Kein GTO-Nachweis/);
    assert.equal(await page.locator("#alle-stacks tbody tr").nth(0).locator("td").nth(3).textContent(), "100");
    assert.equal(await page.locator("#alle-stacks tbody tr").nth(1).locator("td").nth(3).textContent(), "10");
    assert.match(await page.locator("#alle-aktionswerte").textContent(), /Raise auf 2.5/);
    await page.screenshot({ path: path.join(root,"test-results/preflop-stacks.png"), fullPage:true });
  });
  await schritt("Flop, Turn und River als eigene Strategie-Einstiege", async () => {
    for (const phase of ["flop","turn","river"]) {
      await page.locator("#alle-strasse").selectOption(phase); await page.locator("#alle-beispiel").click();
      await page.locator("#alle-episoden").selectOption("1000"); await page.locator("#alle-samples").selectOption("64");
      await page.locator("#alle-form button[type=submit]").click(); await fertig();
      assert.match(await page.locator("#alle-ergebnis").textContent(), new RegExp(phase[0].toUpperCase()+phase.slice(1)+" · SB"));
      assert.ok(await page.locator("#alle-aktionswerte tbody tr").count()>1);
      assert.doesNotMatch(await page.locator("#alle-aktionswerte").textContent(), /NaN|Infinity/);
    }
    await page.screenshot({path:path.join(root,"test-results/alle-streets.png"),fullPage:true});
  });
  await schritt("Hold'em-Modell vollständig laden und ungültige Importe ablehnen", async () => {
    const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#alle-export").click()]);
    const m=JSON.parse(await readFile(await download.path(),"utf8"));
    m.modell.episoden=1234; m.modell.auswertungen=128; m.modell.zeitlimitMs=4321;
    await page.locator("#alle-stack-0").fill("250");
    await page.locator("#alle-datei").setInputFiles({name:"holdem.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(m))});
    await page.waitForFunction(()=>document.getElementById("meldung").textContent.includes("Hold'em-Modell geladen")); await fertig();
    assert.equal(await page.locator("#alle-stack-0").inputValue(),"400");
    assert.equal(await page.locator("#alle-episoden").inputValue(),"1234");
    assert.equal(await page.locator("#alle-samples").inputValue(),"128");
    assert.equal(await page.locator("#alle-zeit").inputValue(),"4321");
    m.modell.episoden=0;m.modell.spieler[0].stack=999;
    await page.locator("#alle-datei").setInputFiles({name:"fehler.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(m))});
    await page.waitForFunction(()=>document.getElementById("meldung").textContent.includes("Trajektorienzahl ist ungültig"));await fertig();
    assert.equal(await page.locator("#alle-stack-0").inputValue(),"400");
    const konflikt={schema:"poker-labor/holdem/1",abgeschlossen:true,modell:{strasse:"river",board:"2c3d4h8s9c",pot:6,hero:1,heroHand:"AsQs",
      spieler:[{stack:100,range:"AsKs"},{stack:100,range:"AsQs,AhQh"}]}};
    await page.locator("#alle-datei").setInputFiles({name:"kartenkonflikt.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(konflikt))});
    await page.waitForFunction(()=>document.getElementById("meldung").textContent.includes("gemeinsam nicht möglich"));await fertig();
    assert.equal(await page.locator("#alle-stack-0").inputValue(),"400");
    assert.equal(await page.locator("#alle-n").inputValue(),"3");
  });
  await schritt("Sechs Sitze, gefoldete Positionen und Historie vor SB", async () => {
    await page.locator("#alle-strasse").selectOption("preflop");await page.locator("#alle-beispiel").click();
    await page.locator("#alle-n").selectOption("6");await page.locator("#alle-hero").selectOption("5");
    await page.locator("#alle-range-5").fill("AhKd,JsTs");
    for(const i of[2,3,4])await page.locator("#alle-fold-"+i).check();
    await page.locator("#alle-episoden").selectOption("1000");await page.locator("#alle-samples").selectOption("64");
    await page.locator("#alle-form button[type=submit]").click();await fertig();
    assert.match(await page.locator("#alle-ergebnis").textContent(),/Preflop · BTN/);
    assert.equal(await page.locator("#alle-stacks tbody tr").count(),6);
    await page.locator("#alle-hero").selectOption("0");await page.locator("#alle-hand").fill("As Ks");
    await page.locator("#alle-historie").fill("raise 2.5");
    await page.locator("#alle-form button[type=submit]").click();await fertig();
    assert.match(await page.locator("#alle-ergebnis").textContent(),/Preflop · SB/);
    assert.match(await page.locator("#alle-aktionswerte").textContent(),/Call/);
  });
  await schritt("Alle-Streets-Worker abbrechen und kleine Anzeige prüfen",async()=>{
    await page.locator("#alle-strasse").selectOption("preflop");await page.locator("#alle-beispiel").click();
    await page.locator("#alle-episoden").selectOption("500000");
    await page.locator("#alle-form button[type=submit]").click();await page.locator("#abbrechen").click();await fertig();
    assert.match(await page.locator("#meldung").textContent(),/abgebrochen/);
    assert.equal(await page.locator("#alle-aktionswerte").count(),0);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await page.screenshot({path:path.join(root,"test-results/alle-streets-klein.png"),fullPage:true});
    await page.setViewportSize({width:1440,height:1100});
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
