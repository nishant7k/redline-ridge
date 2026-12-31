/* The parts around the driving: settings, full screen, sharing a result, first-run hints, and recovering from a graphics crash. */
'use strict';
const HOME = 'https://nishant7k.github.io/redline-ridge/';
const TIPS = ['Follow close behind traffic to refill your nitro.', 'Hit the orange ramps to fly over roadblocks.', 'Brake or drift into tight bends. The barrier is always slower.', 'Shove a patrol car into the barrier to take it out.', 'Near misses, jumps and drifts all earn nitro.', 'Landed on your wheels? Hold the brake to reverse out and carry on.', 'Police can only arrest you when you stop.'];
$('tip').textContent = TIPS[Math.random() * TIPS.length | 0];
/* A page opened straight from disk may not load a manifest, so only ask for it on the web */
if (location.protocol.startsWith('http')) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }));

/* ---------- settings and controls, over the menu or the pause screen ---------- */
const value = (id, t) => { $(id).lastElementChild.textContent = t; };
let under = null; // the sheet to go back to
function openSheet(id) { under = $('pause').hidden ? null : 'pause'; if (under) $(under).hidden = true; $('settings').classList.toggle('inrun', !!under); $(id).hidden = false; drawSettings(); $(id).querySelector('.big').focus({ preventScroll: true }); }
function closeSheet() { const open = ['how', 'settings'].find(k => !$(k).hidden); if (!open) return false; $(open).hidden = true; if (under && G.mode === 'pause') { $(under).hidden = false; $('resume').focus(); } under = null; return true; }
function drawSettings() {
  value('unitBtn', save.unit); value('sideBtn', save.side > 0 ? 'Right' : 'Left'); value('qBtn', save.qSet ? QUALITY[save.q].label : `Auto (${Q.label})`); value('muteBtn', save.mute ? 'Off' : 'On'); value('blurBtn', save.noBlur ? 'Off' : 'On'); value('fullBtn', full.on ? 'On' : 'Off'); $('fullNav').textContent = full.on ? 'Exit full screen' : 'Full screen';
  for (const [id, k] of [['musicVol', 'music'], ['fxVol', 'fx']]) $(id).value = Math.round((save[k] ?? .8) * 100);
}
/* Full screen. iPhones do not offer it to web pages, but do run a page full screen from the Home Screen. */
const full = {
  get can() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); }, get on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  async flip() { const d = document, e = d.documentElement; try { await (this.on ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' })); } catch { } }
};

/* ---------- sharing ---------- */
async function share() {
  const b = $('share'), text = G.brag, url = HOME + '?place=' + placeId;
  if (isTouch && navigator.share) { try { await navigator.share({ title: 'Redline Ridge', text, url }); } catch { } return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); b.textContent = 'Copied, ready to paste'; } catch { b.textContent = 'Could not copy'; } setTimeout(() => b.textContent = 'Share result', 2200);
}

/* ---------- the first run ---------- */
let lesson = 0;
function teach() {
  clearTimeout(lesson); if (save.seen) return; const L = isTouch ? ['The car accelerates by itself', save.tilt ? 'Turn the phone like a wheel to steer' : 'Hold ‹ or › to steer', 'Tap Drift while turning to slide', 'Hold Nitro for a burst of speed'] : ['Hold W or ↑ to accelerate', 'Steer with A and D, or ← and →', 'Tap Space while turning to drift', 'Hold Shift for nitro']; let i = 0;
  const next = () => { if (G.mode === 'menu' || G.mode === 'done') return; if (G.mode !== 'race' || me.rb || $('count').textContent) return lesson = setTimeout(next, 500); if (i === L.length) { save.seen = true; return store(); } say(L[i++], 2600); lesson = setTimeout(next, 3400); }; lesson = setTimeout(next, 400);
}

function wireUi() {
  const on = (id, f) => $(id).onclick = f; for (const id of ['setBtn', 'setNav', 'pauseSet']) on(id, () => openSheet('settings')); for (const id of ['howBtn', 'howBtn2', 'pauseHow']) on(id, () => { if (!$('settings').hidden) { $('settings').hidden = true; const u = under; openSheet('how'); under = u; } else openSheet('how'); }); on('howClose', closeSheet); on('setClose', closeSheet);
  on('share', share); on('fullBtn', () => full.flip()); on('fullNav', () => full.flip()); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, drawSettings);
  $('fullBtn').hidden = $('fullNav').hidden = !full.can; $('homeNote').hidden = full.can || !isTouch || !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  on('blurBtn', () => { save.noBlur = !save.noBlur; store(); pipe.blurOn = !!STEPS[Pace.lvl][3] && !save.noBlur; drawSettings(); });
  for (const [id, k] of [['musicVol', 'music'], ['fxVol', 'fx']]) { $(id).oninput = e => { save[k] = e.target.value / 100; Sound.faders(); }; $(id).onchange = () => { store(); if (k === 'fx') Sound.play('near'); }; }
  /* Phones may take the graphics away from a page in the background. Load again rather than leave a black screen. */
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); G.hold = true; Sound.playing = false; let n = 0; try { const t = JSON.parse(sessionStorage.getItem('rr-lost') || '[]').filter(t => Date.now() - t < 6e4); n = t.push(Date.now()); sessionStorage.setItem('rr-lost', JSON.stringify(t)); } catch { } $('load').hidden = false; $('load').classList.remove('off'); $('loadBar').style.width = 0; if (n > 2) { $('loadMsg').textContent = 'The graphics keep stopping. Close other tabs or apps, then reload this page.'; return; } $('loadMsg').textContent = 'Restarting the graphics'; const go = () => document.hidden ? document.addEventListener('visibilitychange', go, { once: true }) : setTimeout(() => location.reload(), 600); go(); });
}
