/* Career: the cash you earn, what each car costs, and the upgrades you fit in the garage. */
'use strict';
const PRICE = { coupe: 0, rally: 10000, muscle: 16000, hyper: 32000, proto: 55000 }, CLASS = { coupe: 1, rally: 1.1, muscle: 1.3, hyper: 1.8, proto: 2.2 }, STAGE = [1500, 3500, 7000];
const UPS = { engine: ['Engine', 'More speed and power'], grip: ['Tyres', 'More grip in bends'], nitro: ['Nitro', 'Every tank lasts longer'], armour: ['Armour', 'Shrugs off bigger hits'] };
const PRIZE = { race: [3000, 2000, 1400, 900, 600, 400], chase: 3000, time: [2500, 1700, 1100], finish: 500, down: 100, first: 1500, km: 50 };
const money = n => '$' + Math.round(n).toLocaleString('en-US'), owned = id => save.own.includes(id), stage_ = (id, k) => clamp(save.up[id]?.[k] | 0, 0, 3), cost = (id, k) => Math.round(STAGE[stage_(id, k)] * CLASS[id] / 50) * 50;
/* First visit: the starter car, whatever you were already driving, and enough for one upgrade */
function openCareer() {
  if (!Array.isArray(save.own)) { save.own = [...new Set(['coupe', RACER[save.car] ? save.car : 'coupe'])]; save.cash = 2500; }
  save.own = save.own.filter(id => RACER[id]); if (!save.own.includes('coupe')) save.own.unshift('coupe'); save.cash = Math.max(0, Math.round(+save.cash || 0)); save.up ||= {}; save.away ||= {}; save.won ||= {}; if (!LEVELS[save.level]) save.level = 'medium'; if (!save.own.includes(save.car)) save.car = 'coupe';
}
/* The car's figures with its upgrades fitted */
function tuned(id) { const r = RACER[id], [e, g, n, a] = ['engine', 'grip', 'nitro', 'armour'].map(k => stage_(id, k)); return { ...r, top: r.top * (1 + .012 * e), pull: r.pull * (1 + .045 * e), grip: r.grip * (1 + .035 * g), slide: r.slide * (1 + .02 * g), burn: .24 * .85 ** n, shield: 1 - .2 * a, tough: 1.5 * a }; }
/* Races on Easy and Hard keep their own records; Medium keeps the ones from before there were levels */
const raceKey = () => placeId + (save.level === 'medium' ? '' : '-' + save.level);
/* Pay for the run that has just ended: [[what for, how much]] */
function payday(pos, medal) {
  const p = [], L = level(), won = G.race ? pos === 1 : G.chase ? !G.busted : !G.free && medal >= 0, key = placeId + '-' + save.mode;
  if (G.race) p.push([nth(pos) + ' place', PRIZE.race[pos - 1] * L.pay]); else if (G.chase) { if (!G.busted) p.push(['Escape', PRIZE.chase * L.pay]); if (G.downs) p.push(['Takedowns', PRIZE.down * G.downs * L.pay]); } else if (G.free) p.push(['Distance', G.dist / 1000 * PRIZE.km]); else p.push([medal >= 0 ? MEDALS[medal][0] + ' medal' : 'Finish', PRIZE.time[medal] || PRIZE.finish]);
  if (won && !save.won[key]) { save.won[key] = 1; p.push(['First win here', PRIZE.first]); } p.push(['Style', G.score / 15]);
  const out = p.map(([t, n]) => [t, Math.round(n / 10) * 10]).filter(q => q[1] > 0), sum = out.reduce((a, q) => a + q[1], 0); save.cash += sum; return { parts: out, sum };
}
function pay(n) { if (save.cash < n) return false; save.cash -= n; store(); Sound.play('buy'); return true; }
function buyCar() { const id = R0.id; if (owned(id) || !pay(PRICE[id])) return false; save.own.push(id); save.car = id; store(); Sound.rev(); drawMenu(); return true; }
function buyPart(k) { const id = R0.id; if (!owned(id) || stage_(id, k) > 2 || !pay(cost(id, k))) return false; (save.up[id] ||= {})[k] = stage_(id, k) + 1; R0 = tuned(id); store(); drawMenu(); return true; }

/* ---------- the garage panel, beside the car ---------- */
function openShop(on = true) { $('shop').hidden = !on; $('play').hidden = on; $('menu').classList.toggle('shopping', on); $('shopNote').textContent = ''; drawMenu(); findStage(); (on ? $('shopDone') : $('garageBtn')).focus({ preventScroll: true }); }
function drawShop() {
  const id = R0.id, mine = owned(id), price = PRICE[id]; put('cash', money(save.cash)); put('cash2', money(save.cash)); $('menu').classList.toggle('locked', !mine);
  $('ups').hidden = !mine; $('buy').hidden = $('shopAsk').hidden = mine; if (!mine) { const short = price - save.cash; $('buy').textContent = `Buy for ${money(price)}`; $('buy').setAttribute('aria-disabled', short > 0); $('shopAsk').textContent = short > 0 ? `You need ${money(short)} more. Race wins and police escapes pay the most, and Hard pays extra.` : `You can afford the ${R0.name}. It is yours for good, and you can upgrade it.`; return; }
  for (const b of $('ups').children) { const k = b.dataset.u, n = stage_(id, k), full = n > 2, p = full ? 0 : cost(id, k); b.querySelectorAll('i i').forEach((e, i) => e.classList.toggle('on', i < n)); b.lastElementChild.textContent = full ? 'Full' : money(p); b.setAttribute('aria-disabled', full || p > save.cash); b.setAttribute('aria-label', `${UPS[k][0]}: ${UPS[k][1]}. Stage ${n} of 3. ${full ? 'Fully upgraded' : 'Next stage ' + money(p)}`); }
}
function wireShop() {
  for (const k in UPS) { const b = document.createElement('button'); b.dataset.u = k; b.innerHTML = `<span>${UPS[k][0]}<small>${UPS[k][1]}</small></span><i><i></i><i></i><i></i></i><b></b>`; b.onclick = () => { const n = stage_(R0.id, k); $('shopNote').textContent = buyPart(k) ? `${UPS[k][0]} stage ${n + 1} fitted.` : n > 2 ? `${UPS[k][0]} is fully upgraded.` : `You need ${money(cost(R0.id, k) - save.cash)} more.`; }; $('ups').append(b); }
  $('garageBtn').onclick = () => openShop(); $('shopDone').onclick = () => openShop(false); $('buy').onclick = () => { if (buyCar()) { $('shopNote').textContent = `The ${R0.name} is yours.`; findStage(); } }; $('resGarage').onclick = () => { toMenu(); openShop(); };
  for (const b of $('levels').children) b.onclick = () => { save.level = b.dataset.l; store(); drawMenu(); };
}
