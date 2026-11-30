/** Eigenständiges Outcome-Sampling-MCCFR; Chance zieht der Spieladapter frisch.
 * Keine Kartenabstraktion, keine Endwert-Heuristik und keine Konvergenzzusage.
 */
export class OutcomeLerner {
  constructor({ spielerzahl, infosMax, schritteMax, exploration }) {
    if (!Number.isInteger(spielerzahl) || spielerzahl < 2 || spielerzahl > 9
      || !Number.isInteger(infosMax) || infosMax < 1 || !Number.isInteger(schritteMax) || schritteMax < 1
      || !(exploration > 0 && exploration <= 1)) throw new Error("Ungültige Lernparameter.");
    this.n = spielerzahl; this.infosMax = infosMax; this.schritteMax = schritteMax;
    this.exploration = exploration; this.infos = new Map(); this.episoden = 0;
  }

  eintrag(key, anzahl, anlegen = true) {
    let i = this.infos.get(key);
    if (!i && anlegen) {
      if (this.infos.size >= this.infosMax) {
        const e = new Error("Speicherbudget für Informationsmengen erreicht."); e.code = "INFO_BUDGET"; throw e;
      }
      i = { regret: new Float64Array(anzahl), summe: new Float64Array(anzahl), besuche: 0, updates: 0 };
      this.infos.set(key, i);
    }
    if (i && i.regret.length !== anzahl) throw new Error("Eine Informationsmenge besitzt widersprüchliche Aktionen.");
    return i;
  }

  strategie(key, anzahl, durchschnitt = false) {
    const i = this.eintrag(key, anzahl, false);
    const werte = Array.from({ length: anzahl }, (_, a) => i ? Math.max(0, durchschnitt ? i.summe[a] : i.regret[a]) : 0);
    const summe = werte.reduce((s, x) => s + x, 0);
    if (!Number.isFinite(summe)) throw new Error("Die Lerngewichte sind numerisch zu groß. Ein konkreteres Modell wählen.");
    return werte.map((x) => summe > 0 ? x / summe : 1 / anzahl);
  }

  /** Eine Trajektorie; Updates werden erst nach vollständigem Terminal angewandt.
   * Das Chance-Sampling ist in Gegner- und Samplingreichweite identisch und
   * kürzt sich. Durchschnittsgewichte sind je Infoset bis auf eine konstante
   * Chance-Masse proportional zum exakten Own-reach-Durchschnitt.
   */
  episode(spiel, start, rng) {
    const spur = [], reach = Array(this.n).fill(1);
    let s = start, sampleReach = 1;
    while (!spiel.terminal(s)) {
      if (spur.length >= this.schritteMax) throw new Error("Trajektorie überschreitet das Aktionsbudget; kein künstlicher Endwert verwendet.");
      const p = spiel.spieler(s), aktionen = spiel.aktionen(s), key = spiel.information(s, p);
      if (!aktionen.length) throw new Error("Entscheidung ohne legale Aktion.");
      const i = this.eintrag(key, aktionen.length), sigma = this.strategie(key, aktionen.length);
      const q = sigma.map((x) => (1 - this.exploration) * x + this.exploration / sigma.length);
      const x = rng(); let a = q.length - 1, kum = 0;
      for (let j = 0; j < q.length; j++) { kum += q[j]; if (x < kum) { a = j; break; } }
      let gegen = 1;
      for (let j = 0; j < this.n; j++) if (j !== p) gegen *= reach[j];
      spur.push({ i, p, sigma, q: q[a], a, gegen, eigen: reach[p], sampleReach });
      reach[p] *= sigma[a]; sampleReach *= q[a];
      s = spiel.folge(s, aktionen[a]);
    }
    const wert = Array.from({ length: this.n }, (_, p) => spiel.nutzen(s, p));
    const updates = [];
    for (let j = spur.length - 1; j >= 0; j--) {
      const t = spur[j], aktionWert = wert[t.p] / t.q, knotenWert = t.sigma[t.a] * aktionWert;
      const regret = t.sigma.map((_, a) => t.gegen / t.sampleReach * ((a === t.a ? aktionWert : 0) - knotenWert));
      const avg = t.sigma.map((v) => t.eigen / t.sampleReach * v);
      if (![...regret, ...avg, knotenWert, ...wert].every(Number.isFinite)) throw new Error("Numerische Grenze des Sampling-Lerners erreicht.");
      updates.push({ t, regret, avg });
      for (let p = 0; p < this.n; p++) wert[p] *= t.sigma[t.a] / t.q;
    }
    for (const { t, regret, avg } of updates) {
      for (let a = 0; a < avg.length; a++) {
        t.i.regret[a] += regret[a]; t.i.summe[a] += avg[a];
      }
      t.i.besuche++; t.i.updates++;
    }
    this.episoden++;
  }
}
