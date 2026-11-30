/** Reine Paketfunktion; alle Quelldateien kommen vom Aufrufer. */
export function paketBauen({ vorlage, kern, spiel, mccfr, holdem, app, stil, version, regeln }) {
  if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)) throw new Error("VERSION ist ungültig.");
  const lf = (text) => text.replace(/\r\n?/g, "\n");
  [vorlage, kern, spiel, mccfr, holdem, app, stil] = [vorlage, kern, spiel, mccfr, holdem, app, stil].map(lf);
  const scriptSicher = (text) => text.replace(/<\/script/gi, "<\\/script");
  const werte = {
    VERSION: version,
    STIL: stil.replace(/<\/style/gi, "<\\/style"),
    KERN: scriptSicher(kern.replace(/^export /gm, "")),
    SPIEL: scriptSicher("const SPIEL = (() => {\n" + spiel.replace(/^import .*;$/gm, "").replace(/^export /gm, "") + "\nreturn { riverMultiwayLoesen, einsatzStarten, einsatzReihenfolge, setzrundeWechseln, aktionenErmitteln, aktionAusfuehren, potVerteilen, chipzahl };})();"),
    MCCFR: scriptSicher("const MCCFR = (() => {\n" + mccfr.replace(/^export /gm, "") + "\nreturn { OutcomeLerner };})();"),
    HOLDEM: scriptSicher("const HOLDEM = (() => {\nconst { einsatzStarten, einsatzReihenfolge, setzrundeWechseln, aktionenErmitteln, aktionAusfuehren, potVerteilen, chipzahl } = SPIEL;\nconst { OutcomeLerner } = MCCFR;\n"
      + holdem.replace(/^import .*;$/gm, "").replace(/^export /gm, "") + "\nreturn { holdemLoesen, holdemPruefen };})();"),
    APP: scriptSicher(app),
    KONFIG: JSON.stringify({ version, regeln }).replaceAll("<", "\\u003c"),
    RIVER_MAX: String(regeln.riverKombosMax),
    ZEIT_SEKUNDEN: String(regeln.laufzeitStandardMs / 1000),
    ICM_MAX: String(regeln.icmSpielerMax),
    SPIELER_MAX: String(regeln.spielerMax)
  };
  let html = vorlage;
  for (const [key, wert] of Object.entries(werte)) html = html.replaceAll("{{" + key + "}}", () => wert);
  if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error("Nicht ersetzter Platzhalter im HTML-Paket.");
  return html;
}
