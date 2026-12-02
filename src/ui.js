import { analyze, gamblegram, presetInput, PRESET_KEYS, DEFAULTS, sanitize } from './model.js';
import { STR, LOCALES } from './i18n.js';
import { drawGamblegram, drawRuler, drawDelta, SEG_COLORS } from './charts.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CTL = {
  plasma: [
    { k: 'na', min: 110, max: 170, step: 1, u: 'meq' },
    { k: 'cl', min: 70, max: 135, step: 1, u: 'meq' },
    { k: 'hco3', min: 2, max: 45, step: 1, u: 'meq' },
    { k: 'k', min: 2, max: 8, step: 0.1, u: 'meq' },
    { k: 'albumin', min: 1, max: 5.5, step: 0.1, u: 'gdl' },
  ],
  gas: [{ k: 'pco2', min: 10, max: 80, step: 1, u: 'mmhg' }],
  adv: [
    { k: 'glucose', min: 50, max: 1200, step: 10, u: 'mgdl' },
    { k: 'urea', min: 10, max: 300, step: 5, u: 'mgdl' },
    { k: 'osmMeasured', min: 250, max: 400, step: 1, u: 'mosm' },
    { k: 'uNa', min: 0, max: 200, step: 1, u: 'meq' },
    { k: 'uK', min: 0, max: 150, step: 1, u: 'meq' },
    { k: 'uCl', min: 0, max: 250, step: 1, u: 'meq' },
  ],
};
const ALL = [...CTL.plasma, ...CTL.gas, ...CTL.adv];
const DECIMALS = { k: 1, albumin: 1 };
const EXAM_OPTS = ['hagma', 'hagmaAlk', 'hagmaNagma', 'nagma', 'lowAG', 'normal'];

const state = {
  lang: 'es',
  params: { ...DEFAULTS },
  preset: 'normal',
  a: null,
  exam: { on: false, key: null, checked: false, ok: 0, n: 0 },
};

const S = () => STR[state.lang];
const n = (x, d = 0) => new Intl.NumberFormat(LOCALES[state.lang], { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
const t = (k, p) => { const v = S()[k]; return typeof v === 'function' ? v(p || {}, n) : v ?? k; };

/* ---------- language ---------- */
function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && STR[q]) return q;
  try { const s = localStorage.getItem('ag-lang'); if (s && STR[s]) return s; } catch (e) {}
  return (navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
}
function setLang(l) {
  if (!STR[l]) return;
  state.lang = l;
  try { localStorage.setItem('ag-lang', l); } catch (e) {}
  document.documentElement.lang = l;
  document.title = t('docTitle');
  document.querySelectorAll('[data-i]').forEach((el) => (el.textContent = t(el.dataset.i)));
  document.querySelectorAll('[data-i-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.iAria)));
  document.querySelectorAll('.langs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  $('stats').setAttribute('aria-label', l === 'es' ? 'Resultados' : 'Results');
  buildControls();
  buildPresets();
  buildExamOpts();
  $('tableBtn').textContent = t($('dtable').classList.contains('hide') ? 'table' : 'hideTable');
  $('examBtn').textContent = t(state.exam.on ? 'examOff' : 'exam');
  syncURL();
  render();
}

/* ---------- controls ---------- */
function unit(u) { return t('units_' + u); }
function buildControls() {
  for (const [grp, el] of [['plasma', 'ctl-plasma'], ['gas', 'ctl-gas'], ['adv', 'ctl-adv']]) {
    $(el).innerHTML = CTL[grp].map((c) => `
      <div class="ctl">
        <label for="r-${c.k}">${esc(t(c.k))}<span class="unit">${esc(unit(c.u))}</span></label>
        <input type="number" id="n-${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" aria-label="${esc(t(c.k))}">
        <input type="range" id="r-${c.k}" min="${c.min}" max="${c.max}" step="${c.step}">
      </div>`).join('');
  }
  for (const c of ALL) {
    const r = $('r-' + c.k), nb = $('n-' + c.k);
    const on = (v) => { const x = parseFloat(v); if (!Number.isFinite(x)) return; state.params[c.k] = Math.min(c.max, Math.max(c.min, x)); state.preset = null; syncURL(); render(); };
    r.addEventListener('input', () => on(r.value));
    nb.addEventListener('change', () => on(nb.value));
  }
  syncControls();
}
function syncControls() {
  for (const c of ALL) {
    const v = state.params[c.k];
    $('r-' + c.k).value = v;
    const nb = $('n-' + c.k);
    if (document.activeElement !== nb) nb.value = (+v).toFixed(DECIMALS[c.k] || 0);
  }
  $('includeK').checked = !!state.params.includeK;
  $('range').value = state.params.range;
}

/* ---------- presets ---------- */
function buildPresets() {
  $('presets').innerHTML = PRESET_KEYS.map((k) => `<button type="button" class="chip" data-p="${k}" aria-pressed="${state.preset === k}">${esc(t('preset_' + k))}</button>`).join('');
  $('pdesc').textContent = state.preset ? t('pdesc_' + state.preset) : '';
}
function setPreset(key) {
  if (!PRESET_KEYS.includes(key)) return;
  const keep = { includeK: state.params.includeK, range: state.params.range };
  state.params = { ...presetInput(key), ...keep };
  state.preset = key;
  syncControls();
  buildPresets();
  syncURL();
  render();
}

/* ---------- URL ---------- */
function syncURL() {
  const q = new URLSearchParams();
  if (state.preset) q.set('preset', state.preset);
  q.set('lang', state.lang);
  if (state.params.range !== 'modern') q.set('range', state.params.range);
  if (state.params.includeK) q.set('k', '1');
  try { history.replaceState(null, '', '?' + q.toString()); } catch (e) {}
}

/* ---------- render ---------- */
function render() {
  const a = analyze(state.params);
  state.a = a;
  const p = a.input;
  const masked = state.exam.on && !state.exam.checked;

  // diagnosis banner
  const respTxt = a.resp && a.resp !== 'compensated' ? ' ' + t('resp_' + a.resp) : '';
  $('dx').innerHTML = `<strong>${esc(t('dx_' + a.dx))}${esc(respTxt)}</strong>${a.hidden ? `<span class="badge">${esc(t('hiddenBadge'))}</span>` : ''}`;
  $('dx').classList.toggle('masked', masked);

  // stats
  const stat = (lab, val, cls = '') => `<div class="stat ${cls}"><div class="k">${esc(lab)}</div><div class="v">${val}</div></div>`;
  const drTxt = a.dr == null ? esc(t('notApplicable')) : n(a.dr, 2);
  $('stats').innerHTML = [
    stat(t('agLabel'), n(a.ag, 1), a.agCat !== 'normal' ? 'bad' : ''),
    stat(t('agcLabel'), n(a.agc, 1), a.hidden ? 'hi' : a.agcCat !== 'normal' ? 'bad' : ''),
    stat(t('phLabel'), n(a.ph, 2), a.ph < 7.35 || a.ph > 7.45 ? 'bad' : ''),
    stat(t('drLabel'), drTxt, a.dr == null ? 'na' : ''),
    stat(t('osmGapLabel'), n(a.osmGap, 1), a.osmGap > 10 ? 'bad' : ''),
    stat(t('uagLabel'), n(a.uag), a.dx === 'nagma' ? '' : 'na'),
  ].join('');

  // steps
  $('steps').innerHTML = a.steps.map((s) => `<li class="${s.state}">${esc(t(s.key, s.params))}</li>`).join('');
  $('steps').classList.toggle('masked', masked);

  // causes
  const ck = a.dx.startsWith('hagma') ? 'hagma' : a.dx === 'nagma' ? 'nagma' : a.dx === 'lowAG' ? 'lowAG' : 'normal';
  $('causes').innerHTML = S()['causes_' + ck].map((c) => `<li>${esc(c)}</li>`).join('');
  $('causesNote').textContent = S()['causes_' + ck + 'Note'] || '';
  $('causes').classList.toggle('masked', masked);
  $('causesNote').classList.toggle('masked', masked);
  $('deltaNote').textContent = a.dr == null ? t('deltaNA') : '';

  // refs
  $('refs').innerHTML = S().refList.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');

  // legend + table
  const g = gamblegram(a);
  const keys = [...g.cations, ...g.anions].map((s) => s.key);
  $('legend').innerHTML = keys.map((k) => `<span><i class="${k === 'normalGap' ? 'hatch' : ''}" style="${k === 'normalGap' ? '' : 'background:' + SEG_COLORS[k]}"></i>${esc(t('seg_' + k))}</span>`).join('');
  const rows = [
    [t('na'), n(p.na), '135–145'], [t('cl'), n(p.cl), '98–107'], [t('hco3'), n(p.hco3), '22–26'],
    [t('k'), n(p.k, 1), '3,5–5'], [t('albumin'), n(p.albumin, 1), '3,5–5'], [t('pco2'), n(p.pco2), '35–45'],
    [t('agLabel'), n(a.ag, 1), `${n(a.range.low)}–${n(a.range.high)}`], [t('agcLabel'), n(a.agc, 1), `${n(a.range.low)}–${n(a.range.high)}`],
    [t('phLabel'), n(a.ph, 2), '7,35–7,45'], [t('drLabel'), drTxt, '1–2'],
    [t('osmGapLabel'), n(a.osmGap, 1), '≤ 10'], [t('uagLabel'), n(a.uag), '< 0'],
    ...[...g.cations, ...g.anions].map((s) => [t('seg_' + s.key), n(s.v, 1), '']),
  ].map((r) => (state.lang === 'en' ? r.map((c) => String(c).replace(/(\d),(\d)/g, '$1.$2')) : r));
  $('dtable').innerHTML = `<thead><tr><th>${esc(t('tParam'))}</th><th>${esc(t('tValue'))}</th><th>${esc(t('tRef'))}</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody>`;
  $('gdesc').textContent = `${t('gamble')}: ${t('cations')} ${g.cations.map((s) => t('seg_' + s.key) + ' ' + n(s.v, 1)).join(', ')}; ${t('anions')} ${g.anions.map((s) => t('seg_' + s.key) + ' ' + n(s.v, 1)).join(', ')}.`;

  drawAll();
  if (state.exam.on) $('examScore').textContent = t('examScore', { ok: state.exam.ok, n: state.exam.n });
}

function tip(el, html) {
  const tp = $('tip');
  if (!el) { tp.hidden = true; return; }
  const fr = $('gfig').getBoundingClientRect(), r = el.getBoundingClientRect();
  tp.innerHTML = html;
  tp.style.left = (r.left - fr.left + r.width / 2) + 'px';
  tp.style.top = (r.top - fr.top) + 'px';
  tp.hidden = false;
}

function drawAll() {
  const a = state.a;
  if (!a) return;
  drawGamblegram($('gamble'), gamblegram(a), {
    label: (k) => t('seg_' + k), short: (k) => t('short_' + k) || t('seg_' + k), num: (v) => n(v), titles: [t('cations'), t('anions')], tip,
  });
  drawRuler($('ruler'), { value: a.agc, low: a.range.low, high: a.range.high, labels: [t('low'), t('normal'), t('high')], num: (v) => n(v) });
  drawDelta($('gauge'), {
    value: a.dr, active: a.drCat, num: (v, d) => n(v, d),
    labels: { nagma: t('drZone_nagma'), mixed: t('drZone_mixed'), pure: t('drZone_pure'), alkalosis: t('drZone_alkalosis') },
  });
}

/* ---------- exam ---------- */
function buildExamOpts() {
  $('examOpts').innerHTML = EXAM_OPTS.map((k) => `<label><input type="radio" name="ex" value="${k}"><span>${esc(t('dx_' + k))}</span></label>`).join('');
}
function examNew() {
  const pool = PRESET_KEYS.filter((k) => k !== state.exam.key);
  const key = pool[Math.floor(Math.random() * pool.length)];
  state.exam.key = key;
  state.exam.checked = false;
  $('examRes').textContent = '';
  $('examRes').className = 'res';
  document.querySelectorAll('input[name=ex]').forEach((r) => (r.checked = false));
  setPreset(key);
  state.preset = null; // don't reveal the case name
  buildPresets();
  syncURL();
  render();
}
function examToggle() {
  state.exam.on = !state.exam.on;
  $('exam').classList.toggle('hide', !state.exam.on);
  $('examBtn').textContent = t(state.exam.on ? 'examOff' : 'exam');
  $('presets').closest('.card').classList.toggle('hide', state.exam.on);
  if (state.exam.on) examNew(); else { state.exam.checked = false; render(); }
}
function examCheck() {
  const sel = document.querySelector('input[name=ex]:checked');
  if (!sel) { $('examRes').textContent = t('examPick'); $('examRes').className = 'res bad'; return; }
  if (!state.exam.checked) {
    state.exam.n++;
    const ok = sel.value === state.a.dx;
    if (ok) state.exam.ok++;
    $('examRes').textContent = t(ok ? 'examOk' : 'examBad');
    $('examRes').className = 'res ' + (ok ? 'ok' : 'bad');
  }
  state.exam.checked = true;
  render();
}

/* ---------- wiring ---------- */
function init() {
  const q = new URLSearchParams(location.search);
  if (q.get('range') === 'classic') state.params.range = 'classic';
  if (q.get('k') === '1') state.params.includeK = true;
  state.lang = pickLang();
  const pk = q.get('preset');
  if (pk && PRESET_KEYS.includes(pk)) { state.params = { ...presetInput(pk), includeK: state.params.includeK, range: state.params.range }; state.preset = pk; }

  document.querySelectorAll('.langs button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('presets').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) setPreset(b.dataset.p); });
  $('includeK').addEventListener('change', (e) => { state.params.includeK = e.target.checked; syncURL(); render(); });
  $('range').addEventListener('change', (e) => { state.params.range = e.target.value; syncURL(); render(); });
  $('reset').addEventListener('click', () => { state.params = { ...DEFAULTS }; setPreset('normal'); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); $('copy').textContent = t('copied'); setTimeout(() => ($('copy').textContent = t('copy')), 1500); } catch (e) {}
  });
  $('tableBtn').addEventListener('click', () => {
    const hid = $('dtable').classList.toggle('hide');
    $('tableBtn').textContent = t(hid ? 'table' : 'hideTable');
    $('tableBtn').setAttribute('aria-expanded', String(!hid));
  });
  $('examBtn').addEventListener('click', examToggle);
  $('examCheck').addEventListener('click', examCheck);
  $('examNext').addEventListener('click', examNew);
  $('examOpts').addEventListener('change', () => { if ($('examRes').classList.contains('bad') && !state.exam.checked) $('examRes').textContent = ''; });

  const ro = new ResizeObserver(() => drawAll());
  ro.observe($('gfig'));
  ro.observe($('ruler'));

  setLang(state.lang);
}

window.__sim = {
  get params() { return sanitize(state.params); },
  get analysis() { return state.a; },
  get lang() { return state.lang; },
  get preset() { return state.preset; },
  setPreset, setLang, analyze,
};

init();
