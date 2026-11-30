import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { paketBauen } from "../src/paket.mjs";
import { REGELN } from "../src/kern.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const lesen = (name) => readFile(path.join(root, name), "utf8");
const [vorlage, kern, spiel, mccfr, holdem, app, stil, versionText] = await Promise.all([
  lesen("src/index.template.html"), lesen("src/kern.mjs"), lesen("src/spiel.mjs"), lesen("src/mccfr.mjs"), lesen("src/holdem.mjs"), lesen("src/app.js"),
  lesen("src/style.css"), lesen("VERSION")
]);
const version = versionText.trim();
const html = paketBauen({ vorlage, kern, spiel, mccfr, holdem, app, stil, version, regeln: REGELN });
if (process.argv.includes("--check")) {
  const vorhanden = await lesen("Poker-Labor.html");
  if (vorhanden !== html) throw new Error("Poker-Labor.html ist veraltet. npm run build ausführen.");
  console.log("HTML-Paket und VERSION stimmen mit den Quellen überein.");
} else {
  await mkdir(path.join(root, "dist"), { recursive: true });
  await writeFile(path.join(root, "Poker-Labor.html"), html, "utf8");
  await writeFile(path.join(root, "dist/Poker-Labor.html"), html, "utf8");
  for (const name of ["START_HIER.txt", "README.md", "HILFE.md", "CHANGELOG.md", "VERSION", "LICENSE",
    "docs/ALLE_STREETS.md", "docs/SOLVER.md", "docs/REVIEW.md",
    "beispiel/hand-beispiel.json", "beispiel/handverlauf.txt", "beispiel/river-multiway.json", "beispiel/button-100-sb-400-bb-10.json"]) {
    await mkdir(path.dirname(path.join(root, "dist", name)), { recursive: true });
    await writeFile(path.join(root, "dist", name), await lesen(name), "utf8");
  }
  console.log("Offline-Paket gebaut: dist/Poker-Labor.html, Version " + version);
}
