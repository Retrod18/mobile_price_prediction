import { T, $, bars, scene, load, slider, syncOut, clamp, esc } from './lib.js';
import { makeModel } from './model.js';

const M = await load('model.json'), S = M.specs;
const phones = (await load('phones.json')).map((r) => ({ brand: r[0], name: r[1], ...Object.fromEntries(S.map((s, i) => [s, r[i + 2]])), price: r.at(-1) }));
const predict = makeModel(M);
const usd = (v) => `$${Math.round(v).toLocaleString('en')}`;
const full = (p) => (p.name.toLowerCase().startsWith(p.brand.toLowerCase()) || p.brand === 'Apple' ? p.name : `${p.brand} ${p.name}`);

const CTRL = { RAM: ['Memory', 1, 16, 1, ' GB'], Storage: ['Storage', 5, 10, 1, ' GB'], 'Screen Size': ['Screen', 5, 8.1, 0.1, ' inches'], 'Battery Capacity': ['Battery', 2000, 7000, 50, ' mAh'], 'Back Camera': ['Back camera', 5, 200, 1, ' MP'], 'Front Camera': ['Front camera', 2, 60, 1, ' MP'], 'Mobile Weight': ['Weight', 135, 300, 1, ' g'], 'Launched Year': ['Launch year', 2014, 2025, 1, ''] };
const id = (s) => s.toLowerCase().replaceAll(' ', '-');
$('#controls').innerHTML = S.map((s) => slider(id(s), ...CTRL[s].slice(0, 4), CTRL[s][1], CTRL[s][4])).join('');
$('#brand').innerHTML = M.brands.map((b) => `<option>${esc(b)}</option>`).join('');
$('#phones').innerHTML = phones.map((p) => `<option value="${esc(full(p))}">`).join('');
/* storage moves in doublings: 32, 64, 128 ... 1024 */
const read = (s) => (s === 'Storage' ? 2 ** Number($(`#${id(s)}`).value) : Number($(`#${id(s)}`).value));
const label = (s) => { const el = $(`#${id(s)}`); syncOut(el); const o = $(`output[for="${el.id}"]`); if (s === 'Storage') o.textContent = `${2 ** el.value} GB`; if (s === 'Launched Year') o.textContent = el.value; };

let now, picked = null;
const far = (a, b) => S.reduce((d, s) => d + ((s === 'Storage' ? Math.log2(a[s] / b[s]) / 5 : (a[s] - b[s]) / (CTRL[s][2] - CTRL[s][1])) ** 2), 0) + (a.brand === b.brand ? 0 : 0.12);
const STEPS = [['Storage', (v) => v * 2, 1024, 'Double the storage'], ['RAM', (v) => v + 4, 16, '4 GB more memory'], ['Battery Capacity', (v) => v + 500, 7000, '500 mAh more battery'], ['Back Camera', (v) => v + 50, 200, '50 MP more back camera'], ['Front Camera', (v) => v + 16, 60, '16 MP more front camera'], ['Screen Size', (v) => v + 0.3, 8.1, '0.3 inch bigger screen'], ['Launched Year', (v) => v + 1, 2025, 'One year newer']];
function show() {
  const p = predict(now);
  $('#price').textContent = usd(p);
  $('#actual').textContent = picked ? `${full(picked)} really launched at about ${usd(picked.price)}.` : 'This exact phone does not exist in the data.';
  $('#fx').innerHTML = [['India', `₹${Math.round(p * 83.5).toLocaleString('en-IN')}`], ['Pakistan', `Rs ${Math.round(p * 280).toLocaleString('en')}`], ['China', `¥${Math.round(p * 7.25).toLocaleString('en')}`], ['Dubai', `AED ${Math.round(p * 3.67).toLocaleString('en')}`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const ups = STEPS.filter(([s, f, top]) => f(now[s]) <= top + 1e-9).map(([s, f, , l]) => ({ label: l, value: predict({ ...now, [s]: f(now[s]) }) - p })).sort((a, b) => b.value - a.value);
  bars($('#up'), ups.map((u) => ({ ...u, text: `${u.value < -0.5 ? '−' : '+'}${usd(Math.abs(u.value))}` })), { diverge: true, max: Math.max(60, ...ups.map((u) => Math.abs(u.value))) });
  const near = phones.map((q) => [far(now, q), q]).sort((a, b) => a[0] - b[0]).slice(0, 6);
  $('#near').innerHTML = `<thead><tr><th>Phone</th><th class="num">Year</th><th class="num">Memory</th><th class="num">Storage</th><th class="num">Real price</th><th class="num">Model</th></tr></thead><tbody>${near.map(([, q]) => `<tr tabindex="0" data-i="${phones.indexOf(q)}"${q === picked ? ' class="on"' : ''}><td>${esc(full(q))}</td><td class="num">${q['Launched Year']}</td><td class="num">${q.RAM} GB</td><td class="num">${q.Storage} GB</td><td class="num">${usd(q.price)}</td><td class="num">${usd(predict(q))}</td></tr>`).join('')}</tbody>`;
  hero?.redraw();
}
function use(q) {
  picked = q; $('#brand').value = q.brand;
  for (const s of S) { const el = $(`#${id(s)}`); el.value = s === 'Storage' ? Math.round(Math.log2(q[s])) : clamp(q[s], CTRL[s][1], CTRL[s][2]); label(s); }
  now = { ...q }; show();
}
$('#controls').addEventListener('input', (e) => { const s = S.find((x) => id(x) === e.target.id); label(s); now = { ...now, [s]: read(s) }; picked = null; show(); });
document.addEventListener('input', (e) => { if (e.target.id === 'storage') label('Storage'); if (e.target.id === 'launched-year') label('Launched Year'); });
$('#brand').addEventListener('change', () => { now = { ...now, brand: $('#brand').value }; picked = null; show(); });
$('#like').addEventListener('input', () => { const v = $('#like').value.toLowerCase().trim(), q = phones.find((p) => full(p).toLowerCase() === v); if (q) use(q); });
$('#like').addEventListener('change', () => { const w = $('#like').value.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return; const q = phones.find((p) => w.every((x) => full(p).toLowerCase().includes(x))); if (q) use(q); else $('#actual').textContent = 'That phone is not in the data. Try another name.'; });
const row = (e) => { const r = e.target.closest('tr[data-i]'); if (r && (e.type === 'click' || e.key === 'Enter')) use(phones[r.dataset.i]); };
$('#near').addEventListener('click', row); $('#near').addEventListener('keydown', row);

const mid = (a) => { a.sort((x, y) => x - y); return a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
const by = M.brands.map((b) => { const l = phones.filter((p) => p.brand === b).map((p) => p.price); return { label: b, value: mid([...l]), n: l.length }; }).filter((b) => b.n >= 5).sort((a, b) => b.value - a.value);
bars($('#brands'), by.map((b) => ({ ...b, text: usd(b.value), tip: `${b.label}: ${b.n} phones` })));
$('#score').textContent = `On phone families it had not seen, it explained ${Math.round(M.metrics.r2 * 100)}% of the price differences, and half of its estimates landed within $${Math.round(M.metrics.median_abs_error)}. It learned from ${M.metrics.phones} phones launched from 2014 to 2025.`;

/* ── hero: every phone in the data, newer to the right, dearer to the top ── */
const Y0 = 2015.5, Y1 = 2025.6, lo = Math.log(60), hi = Math.log(3000);
const pts = phones.map((p, i) => ({ p, u: clamp((p['Launched Year'] + ((i * 0.618) % 1) * 0.86 - 0.43 - Y0) / (Y1 - Y0), 0, 1), v: (Math.log(p.price) - lo) / (hi - lo), k: 0.75 + (p['Screen Size'] - 5) * 0.14 })).sort((a, b) => b.p.price - a.p.price);
let over = null;
const hero = scene($('#scene'), (g, s) => {
  const wide = s.w > 800, x0 = wide ? s.w * 0.3 : 10, w = s.w - x0 - (wide ? s.w * 0.04 : 10), y0 = wide ? s.h * 0.1 : 76, h = s.h * (wide ? 0.82 : 0.5), z = wide ? 11 : 7;
  over = null; let best = 20;
  for (const q of pts) {
    q.x = x0 + q.u * w; q.y = y0 + (1 - q.v) * h + Math.sin(s.t * 0.7 + q.u * 9 + q.v * 5) * 3;
    const d = Math.hypot(q.x - s.px, q.y - s.py); if (d < best) { best = d; over = q; }
  }
  for (const q of pts) {
    const near = Math.max(0, 1 - Math.hypot(q.x - s.px, q.y - s.py) / 120), a = z * q.k * (1 + near * 0.9), b = a * 1.95, on = q === over || q.p === picked;
    g.globalAlpha = on ? 1 : (0.25 + q.v * 0.6 + near * 0.4) * (wide ? clamp((q.x / s.w - 0.24) * 3.2, 0.12, 1) : 1);
    g.fillStyle = on ? T.ink : q.p.brand === now?.brand ? T.accent : q.v > 0.62 ? T.b : T.neutral;
    g.beginPath(); g.roundRect(q.x - a / 2, q.y - b / 2, a, b, a * 0.24); g.fill();
  }
  g.globalAlpha = 1;
  const tag = over || pts.find((q) => q.p === picked);
  if (tag) {
    g.font = `650 17px ${T.font}`;
    const t = `${full(tag.p)}  ${usd(tag.p.price)}`, tw = g.measureText(t).width + 28, tx = clamp(tag.x - tw / 2, 8, s.w - tw - 8), ty = Math.max(70, tag.y - 66);
    g.fillStyle = T.ink; g.beginPath(); g.roundRect(tx, ty, tw, 38, 12); g.fill();
    g.fillStyle = T.bg; g.fillText(t, tx + 14, ty + 25);
  }
  $('#scene').style.cursor = over ? 'pointer' : '';
});
$('#scene').addEventListener('click', () => { if (over) { use(over.p); $('#dash').scrollIntoView(); } });
use(phones.find((p) => /galaxy s24/i.test(p.name)) || phones[0]);
