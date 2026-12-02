// Dependency-free SVG charts. Each draw function takes an <svg> already in the DOM and redraws at its pixel size.

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Segment colours (validated with the dataviz palette checker; identity also carried by direct labels + table view). */
export const SEG_COLORS = {
  na: '#4B3FE0', k: '#8F87F0', extraCat: '#D4537E',
  cl: '#2F6DB5', hco3: '#5FA0E6', normalGap: 'url(#hatch)', extraAn: '#1FB58C',
};

function size(svg) {
  const r = svg.getBoundingClientRect();
  return { W: Math.max(200, Math.round(r.width)), H: Math.max(160, Math.round(r.height)) };
}

/** Gamblegram: two stacked columns (cations | anions), stacked from the baseline.
 *  segs: { cations:[{key,v}], anions:[{key,v}] }, label(key) → text, num(v) → text, tip(el, html|null). */
export function drawGamblegram(svg, segs, { label, short, num, titles, tip }) {
  const { W, H } = size(svg);
  const narrow = W < 420;
  const top = 26, bottom = 26;
  const plotH = H - top - bottom;
  const total = Math.max(...[segs.cations, segs.anions].map((c) => c.reduce((t, s) => t + s.v, 0)), 1);
  const max = Math.ceil((total + 5) / 20) * 20;
  const y = (v) => top + plotH - (v / max) * plotH;
  const colW = Math.min(120, W * (narrow ? 0.22 : 0.2));
  const gap = narrow ? W * 0.08 : Math.min(80, W * 0.1);
  const x0 = narrow ? 40 : Math.max(48, W * 0.12);
  const xs = [x0, x0 + colW + gap];
  let out = `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="6" height="6" fill="var(--hatch-bg)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--hatch-line)" stroke-width="2"/></pattern></defs>`;
  // grid + axis
  for (let v = 0; v <= max; v += 40) {
    out += `<line x1="${x0 - 6}" x2="${xs[1] + colW}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`;
    out += `<text x="${x0 - 10}" y="${y(v) + 4}" class="tick" text-anchor="end">${num(v)}</text>`;
  }
  const labels = [];
  [segs.cations, segs.anions].forEach((col, ci) => {
    let acc = 0;
    out += `<text x="${xs[ci] + colW / 2}" y="${top - 10}" class="colhead" text-anchor="middle">${esc(titles[ci])}</text>`;
    col.forEach((s, i) => {
      if (s.v <= 0) return;
      const yTop = y(acc + s.v), yBot = y(acc);
      const h = Math.max(0.5, yBot - yTop - (i < col.length - 1 ? 2 : 0)); // 2px surface gap between segments
      const isTop = i === col.length - 1;
      const r = isTop ? Math.min(4, h / 2) : 0;
      const x = xs[ci], w = colW;
      const path = r > 0
        ? `M${x},${yBot}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + w - r}Q${x + w},${yTop} ${x + w},${yTop + r}V${yBot}Z`
        : `M${x},${yBot}V${yTop}H${x + w}V${yBot}Z`;
      out += `<path d="${path}" fill="${SEG_COLORS[s.key]}" data-k="${s.key}" data-v="${s.v}" class="seg${s.key === 'extraAn' || s.key === 'extraCat' ? ' hot' : ''}"/>`;
      const big = h >= 22 && !['normalGap', 'extraAn', 'extraCat'].includes(s.key);
      if (big) out += `<text x="${x + w / 2}" y="${(yTop + yBot) / 2 + 5}" text-anchor="middle" class="inlab">${esc(label(s.key))} ${num(s.v)}</text>`;
      else labels.push({ ci, key: s.key, v: s.v, yc: (yTop + yBot) / 2 });
      acc += s.v;
    });
  });
  // side labels for thin segments (right of anions, left of cations), nudged apart
  for (const ci of [0, 1]) {
    const ls = labels.filter((l) => l.ci === ci).sort((a, b) => a.yc - b.yc);
    let last = -1e9;
    for (const l of ls) { l.ly = Math.max(l.yc, last + 15); last = l.ly; }
    for (const l of ls) {
      const right = ci === 1;
      const xa = right ? xs[1] + colW + 6 : xs[0] + colW + 6;
      const xt = right ? xa + 14 : xa + 14;
      if (!right && narrow) continue;
      out += `<path d="M${xa},${l.yc}H${xa + 6}L${xt - 2},${l.ly}" class="leader"/>`;
      out += `<text x="${xt}" y="${l.ly + 4}" class="sidelab">${esc(short(l.key))} <tspan class="mono">${num(l.v)}</tspan></text>`;
    }
  }
  out += `<line x1="${x0 - 6}" x2="${xs[1] + colW}" y1="${y(0)}" y2="${y(0)}" class="axis"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = out;
  svg.querySelectorAll('.seg').forEach((el) => {
    const show = () => tip(el, `<b>${esc(label(el.dataset.k))}</b> <span class="mono">${num(+el.dataset.v)}</span> mEq/L`);
    el.addEventListener('pointerenter', show);
    el.addEventListener('pointermove', show);
    el.addEventListener('pointerleave', () => tip(null));
  });
}

/** Horizontal ruler with low / normal / high zones and a marker. */
export function drawRuler(svg, { value, low, high, labels, num }) {
  const { W } = size(svg);
  const H = 64;
  const min = Math.min(-5, value - 3), max = Math.max(40, value + 3);
  const x = (v) => 8 + ((v - min) / (max - min)) * (W - 16);
  const zones = [[min, low, 'z-low', labels[0]], [low, high, 'z-norm', labels[1]], [high, max, 'z-high', labels[2]]];
  let out = '';
  zones.forEach(([a, b, c, t], i) => {
    const xa = x(a) + (i ? 1 : 0), xb = x(b) - (i < 2 ? 1 : 0);
    out += `<rect x="${xa}" y="22" width="${Math.max(0, xb - xa)}" height="14" rx="4" class="${c}"/>`;
    if (xb - xa > 46) out += `<text x="${(xa + xb) / 2}" y="54" text-anchor="middle" class="tick">${esc(t)}</text>`;
  });
  [low, high].forEach((v) => (out += `<text x="${x(v)}" y="16" text-anchor="middle" class="tick mono">${num(v)}</text>`));
  const mx = x(Math.max(min, Math.min(max, value)));
  out += `<path d="M${mx - 7},44 L${mx},34 L${mx + 7},44Z" class="marker"/><line x1="${mx}" x2="${mx}" y1="18" y2="38" class="markline"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = out;
}

/** Delta ratio gauge 0–3+, four zones, marker at value (null → greyed). */
export function drawDelta(svg, { value, labels, num, active }) {
  const { W } = size(svg);
  const H = 84;
  const max = 3.2;
  const x = (v) => 8 + (Math.max(0, Math.min(max, v)) / max) * (W - 16);
  const zones = [[0, 0.4, 'nagma'], [0.4, 1, 'mixed'], [1, 2, 'pure'], [2, max, 'alkalosis']];
  let out = '';
  zones.forEach(([a, b, k]) => {
    const xa = x(a) + 1, xb = x(b) - 1;
    out += `<rect x="${xa}" y="20" width="${xb - xa}" height="14" rx="4" class="dz dz-${k}${active === k ? ' on' : ''}"/>`;
    if (xb - xa > 54) out += `<text x="${(xa + xb) / 2}" y="78" text-anchor="middle" class="tick">${esc(labels[k])}</text>`;
  });
  [0.4, 1, 2].forEach((v) => (out += `<text x="${x(v)}" y="14" text-anchor="middle" class="tick mono">${num(v, 1)}</text>`));
  if (value != null) {
    const mx = x(value);
    out += `<path d="M${mx - 7},44 L${mx},34 L${mx + 7},44Z" class="marker"/><text x="${Math.min(W - 20, Math.max(20, mx))}" y="60" text-anchor="middle" class="tick mono strong">${num(value, 2)}</text>`;
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = out;
}

export { NS };
