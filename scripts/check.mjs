import { readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
for (const ordner of ["src", "scripts", "tests"]) {
  for (const datei of await readdir(new URL("../" + ordner + "/", import.meta.url))) {
    if (/\.(mjs|js)$/.test(datei)) execFileSync(process.execPath, ["--check", ordner + "/" + datei], { stdio: "inherit" });
  }
}
console.log("JavaScript-Syntax geprüft.");
