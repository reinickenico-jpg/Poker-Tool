import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { releasePlan, testsAbwarten, tagSicherstellen, releaseVeroeffentlichen } from "./release-plan.mjs";

const plan = releasePlan({
  version: await readFile("VERSION", "utf8"), changelog: await readFile("CHANGELOG.md", "utf8"),
  ref: process.env.GITHUB_REF, commit: process.env.GITHUB_SHA, repository: process.env.GITHUB_REPOSITORY
});
const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (head !== plan.commit) throw new Error("Checkout und Release-Commit stimmen nicht überein.");

if (process.argv.includes("--vorbereiten")) {
  await mkdir("dist", { recursive: true });
  await writeFile("dist/HINWEISE_ZUR_VERSION.md", plan.body + "\n", "utf8");
  if (!process.env.GITHUB_ENV) throw new Error("Release-Vorbereitung benötigt GITHUB_ENV.");
  await appendFile(process.env.GITHUB_ENV, "RELEASE_VERSION=" + plan.version + "\n", "utf8");
  console.log("Release-Paket vorbereitet: " + plan.tag);
} else if (process.argv.includes("--veroeffentlichen")) {
  if (process.env.GITHUB_ACTIONS !== "true" || !process.env.GH_TOKEN) throw new Error("Veröffentlichung nur im autorisierten Release-Workflow.");
  const headers = { Authorization: "Bearer " + process.env.GH_TOKEN, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  async function antwort(response, darfFehlen = false) {
    if (response.status === 404 && darfFehlen) return null;
    if (!response.ok) { const e = new Error("GitHub-Release-API: HTTP " + response.status); e.status = response.status; throw e; }
    return response.status === 204 ? null : response.json();
  }
  const api = (method, pfad, body, darfFehlen = false) => fetch("https://api.github.com/repos/" + plan.repository + pfad, {
    method, headers: { ...headers, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body)
  }).then((r) => antwort(r, darfFehlen));
  const hochladen = async (release, name, bytes) => {
    const url = new URL(release.upload_url.replace(/\{.*$/, ""));
    if (url.protocol !== "https:" || url.hostname !== "uploads.github.com") throw new Error("Unbekanntes Uploadziel.");
    url.searchParams.set("name", name);
    const asset = await antwort(await fetch(url, { method: "POST", headers: { ...headers, "Content-Type": "application/zip" }, body: bytes }));
    return asset;
  };
  const bytes = await readFile(plan.assetName);
  if (!bytes.length) throw new Error("Release-ZIP ist leer.");
  const run = await testsAbwarten({ api, plan, warten: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) });
  console.log("Tests erfolgreich für " + plan.commit + ": " + run.html_url);
  await tagSicherstellen(api, plan);
  const result = await releaseVeroeffentlichen({ api, hochladen, plan, bytes, digest: "sha256:" + createHash("sha256").update(bytes).digest("hex") });
  console.log((result.wiederverwendet ? "Release bereits vollständig: " : "Vorabversion veröffentlicht: ") + result.url);
} else throw new Error("--vorbereiten oder --veroeffentlichen angeben.");
