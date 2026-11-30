import assert from "node:assert/strict";
import { handwert } from "../src/kern.mjs";
const start = Date.now(), counts = Array(9).fill(0), faktor = 15 ** 5;
for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++)
  for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++)
    for (let e = d + 1; e < 52; e++) counts[Math.floor(handwert([a,b,c,d,e]) / faktor)]++;
assert.deepEqual(counts, [1302540,1098240,123552,54912,10200,5108,3744,624,40]);
console.log(JSON.stringify({ haende: counts.reduce((a,b) => a+b, 0), kategorien: counts, dauerMs: Date.now()-start }));
