# Anion gap simulator · Simulario

Interactive teaching simulator of the **serum anion gap**: a live gamblegram, albumin correction, delta ratio, Winter's formula, osmolar gap and urine anion gap, with a step-by-step "¿Qué está pasando?" reasoning panel. Spanish by default, English with one click.

**Live demo:** https://ferasmed-dev.github.io/anion-gap/ · English: https://ferasmed-dev.github.io/anion-gap/?lang=en

![Anion gap simulator screenshot](docs/screenshot.png)

## What it shows

- **Gamblegram.** Cations against anions in two stacked columns that always add up to the same total. The anion gap appears as two bands: the *normal* gap expected for the current albumin (hatched), and any *added unmeasured anions* (green). If the gap falls below normal, the deficit is drawn as *excess unmeasured cations* on the cation side.
- **Albumin correction.** Lower the albumin and the measured AG falls. The corrected AG shows when a high-AG acidosis is being hidden.
- **Classification ruler** with low, normal and high zones for the corrected AG, using the reference range you choose.
- **Delta ratio gauge** (ΔAG / ΔHCO₃⁻) to detect a mixed disorder.
- **Winter's formula** to check respiratory compensation.
- **Osmolar gap** (toxic alcohols) and **urine anion gap** (diarrhoea vs renal tubular acidosis) as the next diagnostic branch.
- **Causes to consider** for each pattern: GOLDMARK for a high AG, the hyperchloraemic causes for a normal AG, and the causes of a low AG.
- **Exam mode.** A random case is loaded with its name, diagnosis and reasoning hidden. The student picks the disorder, then the answer and reasoning are revealed.
- **Data table view** of every value and gamblegram segment.

## Curriculum fit

For **students and teachers at any Spanish medical faculty**. The topic belongs to the common national curriculum (Orden ECI/332/2008):

| | |
|---|---|
| Module | Module I (acid–base physiology) and Module III, *Formación clínica humana* (disorders) |
| Typical subjects | Fisiología, Fisiopatología, Patología médica, Nefrología, Medicina intensiva / Urgencias, Toxicología |
| MIR | High relevance. The anion gap, albumin correction, delta ratio, Winter's formula and osmolar gap come up repeatedly in Nephrology and Intensive Care questions |

## For teachers

Every case has its own link that opens it directly, for projecting in class or sharing. Add `&lang=en` for English, `&range=classic` for the 8–16 range and `&k=1` to include K⁺.

| Case | Link |
|---|---|
| Normal | `?preset=normal` |
| Diabetic ketoacidosis | `?preset=dka` |
| Septic shock (lactate) | `?preset=lactic` |
| Methanol poisoning | `?preset=methanol` |
| Diarrhoea | `?preset=diarrhea` |
| Distal RTA | `?preset=rta` |
| Cirrhosis (albumin 1.8) | `?preset=cirrhosis` |
| IgG myeloma | `?preset=myeloma` |
| DKA + vomiting | `?preset=dkaVomit` |

Example: https://ferasmed-dev.github.io/anion-gap/?preset=cirrhosis&lang=en

## Equations

| Quantity | Formula |
|---|---|
| Anion gap | AG = Na⁺ − (Cl⁻ + HCO₃⁻)  (optionally + K⁺) |
| Albumin-corrected AG | AGc = AG + 2.5 × (4.0 − albumin [g/dL]) |
| Delta ratio | (AGc − normal AG) / (24 − HCO₃⁻), only when HCO₃⁻ is low |
| pH | 6.1 + log₁₀(HCO₃⁻ / (0.03 × pCO₂)) |
| Winter's formula | expected pCO₂ = 1.5 × HCO₃⁻ + 8 ± 2 |
| Calculated osmolality | 2Na⁺ + glucose/18 + urea/6 (urea in mg/dL; with BUN, BUN/2.8) |
| Osmolar gap | measured − calculated osmolality |
| Urine anion gap | UNa⁺ + UK⁺ − UCl⁻ |

### Interpretation thresholds

| Value | Meaning |
|---|---|
| Delta ratio < 0.4 | Normal-AG (hyperchloraemic) acidosis |
| 0.4–1 | High-AG + normal-AG acidosis |
| 1–2 | Pure high-AG acidosis (lactic acidosis is often ≈ 1.6; DKA is often ≈ 1 because ketoanions are lost in urine) |
| > 2 | High-AG acidosis + metabolic alkalosis, or a pre-existing chronic respiratory acidosis |
| Osmolar gap > 10 mOsm/kg | Unmeasured osmoles (methanol, ethylene glycol, also ethanol, mannitol) |
| Urine AG negative | Kidney is excreting NH₄⁺: extrarenal HCO₃⁻ loss (diarrhoea) |
| Urine AG positive | Impaired NH₄⁺ excretion: distal RTA (type 1 or 4) |

## Parameters

| Parameter | Value | Basis |
|---|---|---|
| Normal AG, current analysers (default) | 3–11 mEq/L, mean 7 | Physiology: ion-selective electrode era (Winter et al. 1990) |
| Normal AG, classic | 8–16 mEq/L (12 ± 4), mean 12 | Physiology: flame photometry era (Emmett & Narins 1977) |
| Shift when K⁺ is included | +4 mEq/L on both limits | **Model** assumption (≈ mean plasma K⁺) |
| Albumin factor | 2.5 mEq/L per g/dL | Physiology (Figge et al. 1998) |
| Reference albumin | 4.0 g/dL | Convention |
| Reference HCO₃⁻ for the delta ratio | 24 mEq/L | Convention |
| Metabolic acidosis threshold | HCO₃⁻ < 22 mEq/L | Physiology |
| Winter tolerance | ± 2 mmHg | Physiology |
| Osmolar gap threshold | 10 mOsm/kg | Convention |

Labs differ, so the range is a setting. The app tells the user to use their own laboratory's range.

## Known simplifications

- pH is computed from HCO₃⁻ and pCO₂ (Henderson–Hasselbalch), not entered.
- Only metabolic acidosis is analysed in depth. Respiratory disorders show up only as a failure of compensation (Winter). Alkaloses and chronic respiratory compensation rules are not modelled.
- The *normal gap* band in the gamblegram is the reference mean adjusted for albumin. It is not split into its real components (albumin, phosphate, sulphate, organic anions).
- The delta ratio uses the albumin-corrected AG and the mean of the selected range. Thresholds vary slightly between textbooks.
- The urine anion gap is shown in every case but only interpreted for a normal-AG acidosis. It is unreliable with ketonuria, high urine Na⁺ delivery or volume depletion.
- No time dimension: there are no treatments or "sin tratamiento" counterfactuals. This is a diagnostic snapshot tool.

## Cases (current-analyser range, 3–11)

| Case | Na / Cl / HCO₃ / Alb / pCO₂ | AG | AGc | pH | Delta | Osm gap | Urine AG | Result |
|---|---|---|---|---|---|---|---|---|
| Normal | 140 / 106 / 25 / 4.0 / 40 | 9 | 9 | 7.42 | – | 0 | – | No acidosis, normal AG |
| DKA | 132 / 96 / 8 / 4.2 / 20 | 28 | 27.5 | 7.22 | 1.28 | 7.1 | – | Pure high-AG acidosis |
| Septic shock | 138 / 100 / 14 / 3.0 / 29 | 24 | 26.5 | 7.31 | 1.95 | 4.2 | – | Pure high-AG acidosis |
| Methanol | 140 / 102 / 10 / 4.0 / 23 | 28 | 28 | 7.26 | 1.50 | 39.4 | – | High AG + high osmolar gap |
| Diarrhoea | 136 / 114 / 14 / 4.0 / 29 | 8 | 8 | 7.31 | 0.10 | 3.5 | −35 | Normal-AG acidosis, negative urine AG |
| Distal RTA | 139 / 115 / 15 / 4.0 / 30 | 9 | 9 | 7.32 | 0.22 | 2.0 | +25 | Normal-AG acidosis, positive urine AG |
| Cirrhosis | 134 / 106 / 18 / 1.8 / 35 | 10 | 15.5 | 7.33 | 1.42 | 2.3 | – | High AG hidden by low albumin |
| IgG myeloma | 138 / 111 / 26 / 3.5 / 41 | 1 | 2.3 | 7.43 | – | 4.1 | – | Low AG |
| DKA + vomiting | 135 / 88 / 18 / 4.0 / 35 | 29 | 29 | 7.33 | 3.67 | 8.7 | – | High-AG acidosis + metabolic alkalosis |

Every acidosis case is compensated by Winter's formula. With the **classic** range, the cirrhosis case falls back to "normal" (corrected AG 15.5 < 16), and DKA's delta ratio drops to 0.97. That difference is a useful point to discuss in class.

## Layout

```
index.html           page shell (Simulario brand)
src/model.js         pure functions: AG, corrections, delta ratio, Winter, osmolar/urine gap, classification, presets
src/i18n.js          Spanish and English strings
src/ui.js            DOM, controls, URL state, exam mode (exposes window.__sim)
src/charts.js        dependency-free SVG: gamblegram, ruler, delta gauge
src/styles.css       Simulario brand tokens, light/dark
tests/model.test.js  node:test suite
curriculum.json      topic metadata
```

No build step and no JavaScript dependencies. Brand fonts (Space Grotesk, Inter, JetBrains Mono) load from Google Fonts. If they can't load, the page falls back to system fonts.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Tests

```bash
npm test   # node --test
```

The tests cover baseline values, the direction of each mechanism, the delta ratio and AG boundaries, hidden AG from low albumin, every preset's expected result, gamblegram balance, extreme and invalid inputs, and purity. They run on every push via GitHub Actions.

## Deploy

Settings → Pages → Deploy from a branch → `main` / `(root)`. The site goes live at `https://ferasmed-dev.github.io/anion-gap/`.

## References

- Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. *Clin J Am Soc Nephrol* 2007;2:162–174.
- Figge J, Jabor A, Kazda A, Fencl V. Anion gap and hypoalbuminemia. *Crit Care Med* 1998;26:1807–1810.
- Winter SD, Pearson JR, Gabow PA, et al. The fall of the serum anion gap. *Arch Intern Med* 1990;150:311–313.
- Emmett M, Narins RG. Clinical use of the anion gap. *Medicine* 1977;56:38–54.
- Mehta AN, Emmett JB, Emmett M. GOLD MARK: an anion gap mnemonic for the 21st century. *Lancet* 2008;372:892.
- Rastegar A. Use of the ΔAG/ΔHCO₃⁻ ratio in the diagnosis of mixed acid-base disorders. *J Am Soc Nephrol* 2007;18:2429–2431.
- Batlle DC, et al. The use of the urinary anion gap in the diagnosis of hyperchloremic metabolic acidosis. *N Engl J Med* 1988;318:594–599.
- Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. *Ann Intern Med* 1967;66:312–322.

---

Teaching tool · not for clinical use. MIT licence © 2026 Feras Elhissi.

## References and drawings

Circled numbers in the page open the source of a fact.

- Betts JG et al. *Anatomy and Physiology 2e*, 26.5 Disorders of Acid-Base Balance. OpenStax, 2022 (CC BY 4.0). https://openstax.org/books/anatomy-and-physiology-2e/pages/26-5-disorders-of-acid-base-balance
- Chawla LS et al. Anion gap, anion gap corrected for albumin, base deficit and unmeasured anions in critically ill patients. *BMC Emerg Med*, 2008. https://pmc.ncbi.nlm.nih.gov/articles/PMC2644323/

Drawings are original vector work; no figure was copied or traced. The model and its values did not change with the redesign.
