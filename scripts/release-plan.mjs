/** Reine Release-Planung und nachvollziehbare Veröffentlichung über einen API-Adapter. */
const fordern = (ok, text) => { if (!ok) throw new Error(text); };

export function releasePlan({ version, changelog, ref, commit, repository }) {
  version = version.trim();
  fordern(/^0\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version), "Der aktuelle Ablauf veröffentlicht ausschließlich 0.x-Vorabversionen.");
  fordern(/^[0-9a-f]{40}$/.test(commit), "Ungültiger Release-Commit.");
  fordern(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository), "Ungültiges Repository.");
  const tag = "v" + version;
  fordern(ref === "refs/heads/main" || ref === "refs/tags/" + tag, "Release-Ref und VERSION passen nicht zusammen.");
  const abschnitte = changelog.replace(/\r\n?/g, "\n").split(/(?=^## )/m);
  const abschnitt = abschnitte.find((s) => s.split("\n")[0].startsWith("## [" + version + "] - "));
  fordern(abschnitt && abschnitt.trim().split("\n").length > 2, "VERSION benötigt einen eigenen Changelog-Abschnitt.");
  const marker = "<!-- poker-labor-source:" + commit + " -->";
  return {
    version, tag, commit, repository, marker, assetName: "Poker-Labor-" + version + "-windows.zip",
    title: "Poker-Labor " + version + " · Vorabversion",
    body: "Vorabversion zum lokalen Ausprobieren. ZIP entpacken und Poker-Labor.html öffnen; keine Installation nötig.\n\n"
      + "Alle Setzrunden sind experimentelle Strategienäherungen ohne vollständigen NLHE-GTO-Nachweis. ICM bleibt separat.\n\n"
      + abschnitt.trim() + "\n\n" + marker,
    prerelease: true
  };
}

/** Ein Tag darf weder leichtgewichtig sein noch auf einen anderen Commit zeigen. */
export function tagPruefen(ref, tag, plan) {
  fordern(ref?.object?.type === "tag" && tag?.tag === plan.tag
    && tag.object?.type === "commit" && tag.object.sha === plan.commit,
  "Vorhandener Tag ist nicht annotiert oder zeigt auf einen anderen Release-Commit. Er wird nicht verändert.");
}

/** Wartet ausschließlich auf den neuesten main-Push-Lauf exakt dieses SHAs. */
export async function testsAbwarten({ api, plan, warten, versuche = 120 }) {
  for (let i = 0; i < versuche; i++) {
    const daten = await api("GET", "/actions/workflows/tests.yml/runs?head_sha=" + plan.commit + "&event=push&per_page=100");
    const run = (daten.workflow_runs || []).filter((r) => r.head_sha === plan.commit && r.event === "push" && r.head_branch === "main")
      .sort((a, b) => b.id - a.id)[0];
    if (run?.status === "completed") {
      fordern(run.conclusion === "success", "Tests für den exakten Release-Commit sind nicht erfolgreich.");
      return run;
    }
    if (i + 1 < versuche) await warten(5000);
  }
  throw new Error("Kein grüner Tests-Lauf für den exakten Release-Commit innerhalb des Zeitbudgets.");
}

/** Keine Force-Updates; ein Ref-Rennen muss durch erneutes Lesen bestätigt werden. */
export async function tagSicherstellen(api, plan) {
  const pfad = "/git/ref/tags/" + plan.tag;
  async function pruefen(ref) {
    const tag = ref?.object?.type === "tag" ? await api("GET", "/git/tags/" + ref.object.sha) : null;
    tagPruefen(ref, tag, plan);
  }
  const vorhanden = await api("GET", pfad, undefined, true);
  if (vorhanden) { await pruefen(vorhanden); return; }
  const tag = await api("POST", "/git/tags", {
    tag: plan.tag, message: plan.title, object: plan.commit, type: "commit",
    tagger: { name: "github-actions[bot]", email: "41898282+github-actions[bot]@users.noreply.github.com" }
  });
  try { await api("POST", "/git/refs", { ref: "refs/tags/" + plan.tag, sha: tag.sha }); }
  catch (fehler) {
    if (fehler.status !== 422) throw fehler;
    const ref = await api("GET", pfad); await pruefen(ref); return;
  }
  await pruefen(await api("GET", pfad));
}

/** Wiederholt einen eigenen Draft; veröffentlichte Dateien werden nie ersetzt. */
export async function releaseVeroeffentlichen({ api, hochladen, plan, bytes, digest }) {
  const identitaet = { name: plan.assetName, size: bytes.length, digest };
  fordern(bytes.length > 0 && /^sha256:[0-9a-f]{64}$/.test(digest), "ZIP-Identität ist ungültig.");
  const muster = /<!-- poker-labor-asset:(.+?) -->/g;
  const kennung = (wert) => "<!-- poker-labor-asset:" + JSON.stringify(wert) + " -->";
  function gespeicherteIdentitaet(body) {
    const treffer = [...body.matchAll(muster)];
    fordern(treffer.length === 1, "Draft enthält keine eindeutige gespeicherte ZIP-Identität.");
    let info; try { info = JSON.parse(treffer[0][1]); } catch { throw new Error("Gespeicherte ZIP-Identität ist ungültig."); }
    fordern(info.name === plan.assetName && Number.isSafeInteger(info.size) && info.size > 0
      && /^sha256:[0-9a-f]{64}$/.test(info.digest), "Gespeicherte ZIP-Identität ist ungültig.");
    return info;
  }
  function assetPruefen(asset, erwartet) {
    fordern(asset?.name === erwartet.name && asset.state === "uploaded" && asset.size === erwartet.size
      && asset.digest === erwartet.digest, "Hochgeladenes ZIP stimmt nicht mit der gespeicherten Paket-Identität überein.");
  }
  let release = await api("GET", "/releases/tags/" + plan.tag, undefined, true);
  // Get-by-tag ist für veröffentlichte Releases dokumentiert. Eigene Drafts
  // müssen bei Wiederholungen zusätzlich in der authentifizierten Liste stehen.
  if (!release) {
    for (let page = 1; page <= 100; page++) {
      const liste = await api("GET", "/releases?per_page=100&page=" + page);
      fordern(Array.isArray(liste), "GitHub lieferte keine Release-Liste.");
      const passend = liste.filter((r) => r.tag_name === plan.tag);
      fordern(passend.length <= 1 && !(release && passend.length), "Mehrere Drafts für denselben Tag; keine automatische Übernahme.");
      if (passend.length) release = passend[0];
      if (liste.length < 100) break;
      fordern(page < 100, "Release-Liste überschreitet das Suchbudget.");
    }
  }
  if (!release) release = await api("POST", "/releases", {
    tag_name: plan.tag, target_commitish: plan.commit, name: plan.title, body: plan.body + "\n\n" + kennung(identitaet),
    draft: true, prerelease: true, make_latest: "false"
  });
  fordern(release.tag_name === plan.tag && release.body?.includes(plan.marker), "Bestehender Release stammt nicht aus diesem Release-Plan.");
  let erwartet = gespeicherteIdentitaet(release.body);
  let asset = release.assets?.find((a) => a.name === plan.assetName);
  if (!release.draft) {
    fordern(release.prerelease === true,
      "Vorhandener öffentlicher Release ist unvollständig; veröffentlichte Assets werden nicht ersetzt.");
    assetPruefen(asset, erwartet);
    return { url: release.html_url, wiederverwendet: true };
  }
  if (asset && (asset.state !== "uploaded" || asset.size === 0)) {
    await api("DELETE", "/releases/assets/" + asset.id); asset = null;
  }
  const neu = !asset;
  if (neu) {
    // Ohne vollständiges Asset darf ein neuer Build andere ZIP-Zeitstempel haben.
    // Die neue Identität muss vor dem nächsten Upload dauerhaft im Draft stehen.
    if (erwartet.size !== identitaet.size || erwartet.digest !== identitaet.digest) {
      const body = release.body.replace(muster, () => kennung(identitaet));
      release = await api("PATCH", "/releases/" + release.id, { body });
      erwartet = gespeicherteIdentitaet(release.body);
      fordern(erwartet.size === identitaet.size && erwartet.digest === identitaet.digest, "Neue ZIP-Identität wurde nicht gespeichert.");
    }
    asset = await hochladen(release, plan.assetName, bytes);
  }
  // Auch ein früher als fehlerhaft verworfener uploaded-Upload darf beim
  // Wiederholungslauf niemals ungeprüft zur Veröffentlichung gelangen.
  assetPruefen(asset, erwartet);
  const publik = await api("PATCH", "/releases/" + release.id, { draft: false, prerelease: true, make_latest: "false" });
  fordern(publik.draft === false && publik.prerelease === true, "Vorabversion konnte nicht veröffentlicht werden.");
  return { url: publik.html_url, wiederverwendet: false };
}
