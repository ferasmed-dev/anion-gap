import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyze, anionGap, correctedAG, deltaRatio, pH, wintersExpected, calcOsm, urineAG,
  agCategory, deltaCategory, sanitize, rangeFor, gamblegram, presetInput, PRESET_KEYS, PRESETS, DEFAULTS, RANGES,
} from '../src/model.js';

const close = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test('healthy defaults: normal AG, pH 7.35–7.45, no acidosis', () => {
  const a = analyze(DEFAULTS);
  assert.equal(a.ag, 9);
  assert.equal(a.agCat, 'normal');
  assert.ok(a.ph > 7.35 && a.ph < 7.45);
  assert.equal(a.metAcidosis, false);
  assert.equal(a.dx, 'normal');
  close(a.osmGap, 0, 0.5);
});

test('AG formula, with and without K', () => {
  const p = sanitize({ na: 140, cl: 100, hco3: 24, k: 4 });
  assert.equal(anionGap(p), 16);
  assert.equal(anionGap({ ...p, includeK: true }), 20);
  const r = rangeFor({ range: 'classic', includeK: true });
  assert.deepEqual(r, { low: 12, high: 20, mean: 16 });
});

test('albumin correction: +2.5 per g/dL below 4', () => {
  assert.equal(correctedAG(10, 4), 10);
  assert.equal(correctedAG(10, 2), 15);
  assert.equal(correctedAG(10, 5), 7.5);
});

test('raising Cl or HCO3 lowers the AG; raising Na raises it', () => {
  const b = analyze(DEFAULTS).ag;
  assert.ok(analyze({ ...DEFAULTS, cl: 110 }).ag < b);
  assert.ok(analyze({ ...DEFAULTS, hco3: 30 }).ag < b);
  assert.ok(analyze({ ...DEFAULTS, na: 145 }).ag > b);
});

test('delta ratio categories and null when HCO3 is not low', () => {
  assert.equal(deltaRatio(20, 24, 7), null);
  close(deltaRatio(19, 12, 7), 1);
  assert.equal(deltaCategory(0.2), 'nagma');
  assert.equal(deltaCategory(0.7), 'mixed');
  assert.equal(deltaCategory(1.5), 'pure');
  assert.equal(deltaCategory(2.5), 'alkalosis');
  assert.equal(deltaCategory(null), null);
});

test('Henderson–Hasselbalch and Winter', () => {
  close(pH(24, 40), 7.4, 0.01);
  assert.ok(pH(12, 40) < pH(24, 40));
  const w = wintersExpected(10);
  assert.equal(w.expected, 23);
  assert.equal(w.low, 21);
  assert.equal(w.high, 25);
});

test('respiratory compensation classification', () => {
  const base = { ...DEFAULTS, hco3: 12, cl: 116 };
  assert.equal(analyze({ ...base, pco2: 26 }).resp, 'compensated');
  assert.equal(analyze({ ...base, pco2: 40 }).resp, 'respAcidosis');
  assert.equal(analyze({ ...base, pco2: 18 }).resp, 'respAlkalosis');
});

test('osmolar gap and urine AG', () => {
  close(calcOsm({ na: 140, glucose: 90, urea: 30 }), 290);
  assert.equal(urineAG({ uNa: 20, uK: 15, uCl: 70 }), -35);
});

test('AG categories at the boundaries', () => {
  const r = RANGES.modern;
  assert.equal(agCategory(3, r), 'normal');
  assert.equal(agCategory(11, r), 'normal');
  assert.equal(agCategory(2.9, r), 'low');
  assert.equal(agCategory(11.1, r), 'high');
});

test('hypoalbuminemia can hide a high AG', () => {
  const a = analyze({ ...DEFAULTS, na: 134, cl: 106, hco3: 18, albumin: 1.8, pco2: 35 });
  assert.equal(a.agCat, 'normal');
  assert.equal(a.agcCat, 'high');
  assert.equal(a.hidden, true);
  assert.equal(a.dx, 'hagma');
});

test('every preset behaves as documented (modern range)', () => {
  for (const k of PRESET_KEYS) {
    const a = analyze(presetInput(k));
    const e = PRESETS[k].expect;
    assert.equal(a.dx, e.dx, `${k} dx`);
    if (e.drCat) assert.equal(a.drCat, e.drCat, `${k} drCat`);
    if ('osmHigh' in e) assert.equal(a.osmGap > 10, e.osmHigh, `${k} osm`);
    if (e.uagSign) assert.equal(Math.sign(a.uag), e.uagSign, `${k} uag`);
    if (e.hidden) assert.equal(a.hidden, true, `${k} hidden`);
    if (a.metAcidosis) assert.equal(a.resp, 'compensated', `${k} Winter`);
  }
});

test('classic range shifts interpretation (cirrhosis no longer high)', () => {
  const a = analyze(presetInput('cirrhosis', { range: 'classic' }));
  assert.equal(a.agcCat, 'normal');
});

test('gamblegram always balances cations and anions', () => {
  for (const k of PRESET_KEYS) for (const includeK of [false, true]) {
    const g = gamblegram(analyze(presetInput(k, { includeK })));
    const s = (xs) => xs.reduce((t, x) => t + x.v, 0);
    close(s(g.cations), s(g.anions), 1e-9);
    for (const x of [...g.cations, ...g.anions]) assert.ok(x.v >= 0 && Number.isFinite(x.v), `${k} ${x.key}`);
  }
});

test('extreme and invalid inputs never produce NaN', () => {
  for (const bad of [{ na: 'x', hco3: -5, pco2: 0, albumin: NaN }, { na: 1e9, cl: -1e9, hco3: 1e9 }, {}]) {
    const a = analyze(bad);
    for (const k of ['ag', 'agc', 'ph', 'osmGap', 'uag']) assert.ok(Number.isFinite(a[k]), k);
  }
});

test('analyze is pure (does not mutate input)', () => {
  const inp = { ...DEFAULTS, hco3: 10 };
  const copy = JSON.stringify(inp);
  analyze(inp);
  assert.equal(JSON.stringify(inp), copy);
  assert.deepEqual(analyze(inp), analyze(inp));
});
