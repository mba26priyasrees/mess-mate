import { setMenuVersion } from '@/agent/menu'; setMenuVersion('calorie');
// Replays the Python world through the TypeScript agent and compares every number. Run: npx tsx scripts/parity.ts
import fs from 'fs';
import { MEALS } from '../src/agent/config';
import { newState, expectedDiners, cookKg, learn, chooseFreq, normInv, Ahead } from '../src/agent/engine';
import { menuFor } from '../src/agent/menu';
const P = JSON.parse(fs.readFileSync(__dirname + '/parity.json', 'utf8'));
const DAYS = 40; const s = newState();
let maxRel = 0, n = 0; const worst: string[] = [];
const cmp = (a: number, b: number, tag: string) => { const r = Math.abs(a - b) / Math.max(1e-9, Math.abs(b)); n++; if (r > maxRel) { maxRel = r; worst[0] = `${tag}: ts=${a} py=${b}`; } };
const ctxFor = (): Ahead => ({ dateOf: j => P.dates[j], flagOf: j => P.flag[j], sigAt: (j, m) => P.sig[`${j}|${m}`] });
for (let i = 0; i < DAYS; i++) {
  if (i % 28 === 0) { chooseFreq(s, ctxFor(), i); for (const [k, v] of Object.entries(P.freq[String(i)])) if (s.freq[k] !== v) { console.log('FREQ MISMATCH', i, k, s.freq[k], v); process.exitCode = 1; } }
  for (const m of MEALS) {
    const date = P.dates[i], sig = P.sig[`${i}|${m}`], flag = P.flag[i], items = menuFor(date, m);
    const mu = expectedDiners(s, sig, flag, date, m), cooked = cookKg(s, mu, items);
    cmp(mu, P.mu[`${i}|${m}`], `mu ${i}|${m}`); cooked.forEach((c, x) => cmp(c, P.cooked[`${i}|${m}`][x], `cook ${i}|${m}|${x}`));
    const dem: number[] = P.demand[`${i}|${m}`];
    learn(s, { date, meal: m, flag, sig, served: P.truth[`${i}|${m}`], muUsed: mu, dishes: items.map((it, x) => ({ dishId: it.d, grams: it.g, cookedKg: cooked[x], consumedKg: Math.min(cooked[x], dem[x]), ranOut: dem[x] > cooked[x] })) });
  }
}
for (const [k, v] of Object.entries<number>(P.final.take)) cmp(s.take[k], v, `take ${k}`);
for (const [k, v] of Object.entries<number>(P.final.dish_err)) cmp(s.dishErr[k], v, `dishErr ${k}`);
cmp(s.dinerErr, P.final.diner_err, 'dinerErr');
for (const [k, v] of Object.entries<number>(P.final.sr)) cmp(s.sr[k], v, `sr ${k}`);
cmp(normInv(0.8333333333333334), 0.967421566101701, 'normInv');
console.log(`compared ${n} numbers; max relative difference ${maxRel.toExponential(2)} (${worst[0]})`);
if (maxRel > 1e-6) process.exitCode = 1; else console.log('PARITY OK');
