"""Dump a synthetic world + Python agent outputs so the TypeScript port can be checked number-for-number."""
import sys, json
sys.path.insert(0, '/home/claude/work/mess-agent')
from core import *
DAYS = 40
w = World(0, DAYS); ag = Agent(); out = dict(dates=[str(d) for d in w.dates], flag=[w.flag[i] for i in range(DAYS + 8)], sig={}, truth={}, demand={}, mu={}, cooked={}, freq={})
out['sig'] = {f'{i}|{m}': w.sig[i, m] for i in range(DAYS + 8) for m in MEALS}
for i in range(DAYS):
    if i % 28 == 0: ag.choose_freq(w, i); out['freq'][str(i)] = dict(ag.freq)
    for m in MEALS:
        mu = ag.mu(w.sig[i, m], w.flag[i], w.dates[i], m); cooked = ag.cook(mu, w.dates[i], m)
        out['mu'][f'{i}|{m}'] = mu; out['cooked'][f'{i}|{m}'] = cooked
        out['truth'][f'{i}|{m}'] = w.truth[i, m]; out['demand'][f'{i}|{m}'] = w.demand[i, m]
        ag.update(w, i, m, cooked, w.demand[i, m], mu, w.flag[i], w.dates[i])
out['final'] = dict(take=ag.take, dish_err=ag.dish_err, diner_err=ag.diner_err, sr={f'{a}|{b}': v for (a, b), v in ag.sr.items()})
json.dump(out, open('/home/claude/work/mess-app/scripts/parity.json', 'w'))
print('dumped', len(out['mu']), 'services')
