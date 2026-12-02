// Anion gap model — pure functions only (no DOM).
// Units: electrolytes mEq/L (= mmol/L for monovalent ions), albumin g/dL,
// glucose and urea mg/dL, osmolality mOsm/kg, pCO2 mmHg.

/** Reference ranges for the serum anion gap (Na − Cl − HCO3).
 *  classic: 12 ± 4 mEq/L, flame photometry / older analysers (Emmett & Narins 1977).
 *  modern:  3–11 mEq/L with ion-selective electrodes (Winter et al. 1990); mean ≈ 7.
 *  Labs differ — always prefer your own laboratory's range. */
export const RANGES = {
  modern: { low: 3, high: 11, mean: 7 },
  classic: { low: 8, high: 16, mean: 12 },
};

/** Default inputs: a healthy adult. Each value is a textbook mid-normal value. */
export const DEFAULTS = {
  na: 140,       // 135–145 mEq/L
  cl: 106,       // 98–107 mEq/L
  hco3: 25,      // 22–26 mEq/L
  k: 4,          // 3.5–5 mEq/L
  albumin: 4.0,  // 3.5–5 g/dL (reference value used in the albumin correction)
  pco2: 40,      // 35–45 mmHg
  glucose: 90,   // mg/dL
  urea: 30,      // mg/dL (BUN ≈ urea / 2.14)
  osmMeasured: 290, // mOsm/kg
  uNa: 40, uK: 30, uCl: 80, // spot urine, mEq/L
  includeK: false,
  range: 'modern',
};

export const NORMAL_HCO3 = 24;        // reference HCO3 for the delta ratio
export const ALBUMIN_REF = 4.0;       // g/dL
export const ALBUMIN_FACTOR = 2.5;    // mEq/L of AG per g/dL of albumin (Figge et al. 1998)
export const K_SHIFT = 4;             // Model: adding K raises the reference range by ≈ mean K (4)
export const OSM_GAP_HIGH = 10;       // mOsm/kg
export const WINTER_TOL = 2;          // mmHg

const r1 = (x) => Math.round(x * 10) / 10;
const finite = (x, d = 0) => (Number.isFinite(x) ? x : d);

/** Sanitise inputs: clamp to physiological/extreme-but-possible bounds. */
export function sanitize(p) {
  const q = { ...DEFAULTS, ...p };
  const c = (v, lo, hi, d) => Math.min(hi, Math.max(lo, finite(+v, d)));
  return {
    ...q,
    na: c(q.na, 90, 190, DEFAULTS.na),
    cl: c(q.cl, 50, 150, DEFAULTS.cl),
    hco3: c(q.hco3, 1, 60, DEFAULTS.hco3),
    k: c(q.k, 1, 10, DEFAULTS.k),
    albumin: c(q.albumin, 0.5, 6, DEFAULTS.albumin),
    pco2: c(q.pco2, 8, 120, DEFAULTS.pco2),
    glucose: c(q.glucose, 10, 2000, DEFAULTS.glucose),
    urea: c(q.urea, 5, 400, DEFAULTS.urea),
    osmMeasured: c(q.osmMeasured, 200, 450, DEFAULTS.osmMeasured),
    uNa: c(q.uNa, 0, 300, DEFAULTS.uNa),
    uK: c(q.uK, 0, 300, DEFAULTS.uK),
    uCl: c(q.uCl, 0, 300, DEFAULTS.uCl),
    includeK: !!q.includeK,
    range: RANGES[q.range] ? q.range : 'modern',
  };
}

export function rangeFor(p) {
  const base = RANGES[p.range] || RANGES.modern;
  const s = p.includeK ? K_SHIFT : 0;
  return { low: base.low + s, high: base.high + s, mean: base.mean + s };
}

/** AG = Na − (Cl + HCO3)  [+ K if includeK] */
export function anionGap(p) {
  return p.na + (p.includeK ? p.k : 0) - p.cl - p.hco3;
}

/** Albumin-corrected AG = AG + 2.5 × (4.0 − albumin) */
export function correctedAG(ag, albumin) {
  return ag + ALBUMIN_FACTOR * (ALBUMIN_REF - albumin);
}

/** Delta ratio = (AGc − normal AG) / (24 − HCO3). null if HCO3 ≥ 24 (no fall to compare). */
export function deltaRatio(agc, hco3, mean) {
  const dHco3 = NORMAL_HCO3 - hco3;
  if (dHco3 <= 0.5) return null;
  return (agc - mean) / dHco3;
}

/** Henderson–Hasselbalch: pH = 6.1 + log10(HCO3 / (0.03 × pCO2)) */
export function pH(hco3, pco2) {
  return 6.1 + Math.log10(hco3 / (0.03 * pco2));
}

/** Winter's formula: expected pCO2 = 1.5 × HCO3 + 8 ± 2 */
export function wintersExpected(hco3) {
  const e = 1.5 * hco3 + 8;
  return { expected: e, low: e - WINTER_TOL, high: e + WINTER_TOL };
}

/** Calculated osmolality = 2Na + glucose/18 + urea/6 (urea in mg/dL; with BUN use BUN/2.8) */
export function calcOsm(p) {
  return 2 * p.na + p.glucose / 18 + p.urea / 6;
}

/** Urine anion gap = UNa + UK − UCl */
export function urineAG(p) {
  return p.uNa + p.uK - p.uCl;
}

export function agCategory(ag, range) {
  if (ag < range.low) return 'low';
  if (ag > range.high) return 'high';
  return 'normal';
}

export function deltaCategory(dr) {
  if (dr == null) return null;
  if (dr < 0.4) return 'nagma';      // hyperchloremic (normal-AG) acidosis
  if (dr < 1) return 'mixed';        // high-AG + normal-AG acidosis
  if (dr <= 2) return 'pure';        // pure high-AG acidosis
  return 'alkalosis';                // high-AG acidosis + metabolic alkalosis (or chronic resp. acidosis)
}

/** Full analysis. Returns numbers + a diagnosis key + ordered reasoning steps (keys + params for i18n). */
export function analyze(input) {
  const p = sanitize(input);
  const range = rangeFor(p);
  const ag = anionGap(p);
  const agc = correctedAG(ag, p.albumin);
  const ph = pH(p.hco3, p.pco2);
  const win = wintersExpected(p.hco3);
  const osmCalc = calcOsm(p);
  const osmGap = p.osmMeasured - osmCalc;
  const uag = urineAG(p);
  const agCat = agCategory(ag, range);
  const agcCat = agCategory(agc, range);
  const metAcidosis = p.hco3 < 22;
  const dr = metAcidosis ? deltaRatio(agc, p.hco3, range.mean) : null;
  const drCat = deltaCategory(dr);
  const expectedAG = range.mean - ALBUMIN_FACTOR * (ALBUMIN_REF - p.albumin); // normal AG for this albumin
  const excess = agc - range.mean; // unmeasured anions above (or below) normal

  let resp = null;
  if (metAcidosis) {
    if (p.pco2 > win.high) resp = 'respAcidosis';
    else if (p.pco2 < win.low) resp = 'respAlkalosis';
    else resp = 'compensated';
  }

  const hidden = agCat !== 'high' && agcCat === 'high'; // AG masked by hypoalbuminemia

  let dx;
  if (metAcidosis) {
    if (agcCat === 'high') dx = drCat === 'alkalosis' ? 'hagmaAlk' : drCat === 'mixed' || drCat === 'nagma' ? 'hagmaNagma' : 'hagma';
    else dx = 'nagma';
  } else if (agcCat === 'high') dx = 'hagmaAlk'; // high AG with normal/high HCO3: hidden acidosis + alkalosis
  else if (agCat === 'low' && agcCat === 'low') dx = 'lowAG';
  else if (p.hco3 > 26) dx = 'alkalosis';
  else dx = 'normal';

  const steps = [];
  steps.push({ key: 'stepPH', params: { ph: ph, hco3: p.hco3, pco2: p.pco2 },
    state: ph < 7.35 ? 'bad' : ph > 7.45 ? 'warn' : 'ok' });
  if (metAcidosis) steps.push({ key: 'step' + cap(resp), params: { exp: win.expected, low: win.low, high: win.high, pco2: p.pco2 }, state: resp === 'compensated' ? 'ok' : 'warn' });
  steps.push({ key: 'stepAG', params: { ag, low: range.low, high: range.high, k: p.includeK }, state: agCat === 'normal' ? 'ok' : 'bad', cat: agCat });
  if (Math.abs(p.albumin - ALBUMIN_REF) >= 0.3) steps.push({ key: hidden ? 'stepAlbHidden' : 'stepAlb', params: { alb: p.albumin, agc }, state: hidden ? 'bad' : 'ok' });
  if (dx === 'hagma' || dx === 'hagmaAlk' || dx === 'hagmaNagma') {
    if (dr != null) steps.push({ key: 'stepDelta_' + drCat, params: { dr }, state: drCat === 'pure' ? 'ok' : 'warn' });
    steps.push({ key: osmGap > OSM_GAP_HIGH ? 'stepOsmHigh' : 'stepOsmNormal', params: { gap: osmGap }, state: osmGap > OSM_GAP_HIGH ? 'bad' : 'ok' });
  }
  if (dx === 'nagma') {
    steps.push({ key: uag < 0 ? 'stepUAGneg' : 'stepUAGpos', params: { uag }, state: 'warn' });
  }
  if (dx === 'lowAG') steps.push({ key: 'stepLow', params: { agc }, state: 'warn' });

  return {
    input: p, range, ag, agc, ph, winter: win, osmCalc, osmGap, uag,
    agCat, agcCat, dr, drCat, resp, hidden, dx, steps, metAcidosis, expectedAG, excess,
  };
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/** Gamblegram segments (mEq/L) for drawing. Cations: Na (+K). Anions: Cl, HCO3, normal AG band, extra unmeasured anions.
 *  If AG is below normal, the deficit is drawn as "extra unmeasured cations" on the cation side. */
export function gamblegram(a) {
  const p = a.input;
  const normalBand = Math.max(0, a.expectedAG);
  const extra = a.ag - normalBand; // unmeasured anions beyond the normal for this albumin
  return {
    cations: [
      { key: 'na', v: p.na },
      ...(p.includeK ? [{ key: 'k', v: p.k }] : []),
      ...(extra < 0 ? [{ key: 'extraCat', v: -extra }] : []),
    ],
    anions: [
      { key: 'cl', v: p.cl },
      { key: 'hco3', v: p.hco3 },
      { key: 'normalGap', v: normalBand },
      ...(extra > 0 ? [{ key: 'extraAn', v: extra }] : []),
    ],
  };
}

/** Clinical presets. Values are representative teaching cases, chosen so each lands in its category
 *  with both reference ranges where possible. `expect` documents the intended result under the modern range. */
export const PRESETS = {
  normal: { na: 140, cl: 106, hco3: 25, k: 4, albumin: 4.0, pco2: 40, glucose: 90, urea: 30, osmMeasured: 290, uNa: 40, uK: 30, uCl: 80,
    expect: { dx: 'normal' } },
  dka: { na: 132, cl: 96, hco3: 8, k: 5.5, albumin: 4.2, pco2: 20, glucose: 550, urea: 50, osmMeasured: 310, uNa: 40, uK: 40, uCl: 60,
    expect: { dx: 'hagma', drCat: 'pure', osmHigh: false } },
  lactic: { na: 138, cl: 100, hco3: 14, k: 4.5, albumin: 3.0, pco2: 29, glucose: 140, urea: 60, osmMeasured: 298, uNa: 30, uK: 30, uCl: 50,
    expect: { dx: 'hagma', drCat: 'pure', osmHigh: false } },
  methanol: { na: 140, cl: 102, hco3: 10, k: 4.5, albumin: 4.0, pco2: 23, glucose: 100, urea: 30, osmMeasured: 330, uNa: 40, uK: 30, uCl: 60,
    expect: { dx: 'hagma', drCat: 'pure', osmHigh: true } },
  diarrhea: { na: 136, cl: 114, hco3: 14, k: 3.0, albumin: 4.0, pco2: 29, glucose: 90, urea: 45, osmMeasured: 288, uNa: 20, uK: 15, uCl: 70,
    expect: { dx: 'nagma', uagSign: -1 } },
  rta: { na: 139, cl: 115, hco3: 15, k: 3.0, albumin: 4.0, pco2: 30, glucose: 90, urea: 30, osmMeasured: 290, uNa: 50, uK: 30, uCl: 55,
    expect: { dx: 'nagma', uagSign: 1 } },
  cirrhosis: { na: 134, cl: 106, hco3: 18, k: 3.8, albumin: 1.8, pco2: 35, glucose: 100, urea: 25, osmMeasured: 280, uNa: 20, uK: 30, uCl: 40,
    expect: { dx: 'hagma', hidden: true, drCat: 'pure' } },
  myeloma: { na: 138, cl: 111, hco3: 26, k: 4.2, albumin: 3.5, pco2: 41, glucose: 95, urea: 40, osmMeasured: 292, uNa: 40, uK: 30, uCl: 80,
    expect: { dx: 'lowAG' } },
  dkaVomit: { na: 135, cl: 88, hco3: 18, k: 3.6, albumin: 4.0, pco2: 35, glucose: 450, urea: 50, osmMeasured: 312, uNa: 20, uK: 40, uCl: 10,
    expect: { dx: 'hagmaAlk', drCat: 'alkalosis' } },
};

export const PRESET_KEYS = Object.keys(PRESETS);

export function presetInput(key, extra = {}) {
  const { expect, ...vals } = PRESETS[key] || PRESETS.normal;
  return sanitize({ ...DEFAULTS, ...vals, ...extra });
}

export const fmt = { r1 };
