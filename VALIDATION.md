# Validation report

Every number this calculator shows was compared with R. Result: **all 10,741 sample-size test cases give exactly the same n as the R code of the matching package.**

Checked on 18 December 2026 with R 4.5.3 and Node.js 22.

## 1. Same result as the R packages

The R code of each package was reproduced line by line from its published source and run over a grid of inputs. `validation/compare.js` then runs this calculator on the same inputs.

| Design | Same method as (R) | Test cases | Different n | Largest relative difference before rounding |
|---|---|---:|---:|---:|
| Prevalence (+ design effect, finite population correction) | `presize::prec_prop(method = "wald")` | 1,296 | 0 | 5e-15 |
| Diagnostic accuracy (Buderer 1996) | `presize::prec_sens()`, `presize::prec_spec()` (`method = "wald"`) | 3,240 | 0 | 4e-15 |
| Kappa, yes/no rating, 2–6 raters (Donner & Eliasziw 1992) | `kappaSize::PowerBinary()` | 4,050 | 0 | 9e-13 |
| ICC, hypothesis test (Walter et al. 1998) | `ICC.Sample.Size::calculateIccSampleSize()` | 1,480 | 0 | 5e-15 |
| ICC, CI width (Bonett 2002) | `presize::prec_icc()` | 675 | 0 | 5e-15 |
| Normal quantiles (z values) | `qnorm()` | 23 | 0 | 9e-16 (absolute) |

Notes
- **Kappa:** kappaSize finds the chi-square non-centrality with a search that stops when it is within 1e-5. The calculator uses the same search, so it prints the same n as the package. With the exact root, 4 of the 4,050 cases would be 1 subject different; both versions are in the test.
- **Kappa, 3–6 raters:** kappaSize types a separate formula for each number of raters. The calculator uses one general formula; all 3–6 rater cases match.
- CRAN could not be reached from the machine that built the tool, so the packages' code was reproduced instead of installed. To check against the installed packages yourself, run `validation/check-with-R-packages.R` in R (15 examples, prints `ALL MATCH`).

## 2. Known examples

| Example | Calculator |
|---|---:|
| Prevalence 50%, ±5 points, 95% (the classic textbook number) | 385 |
| Bonett (2002) example: ICC 0.85, k = 4, CI width 0.20 (also a presize unit test) | 20 |
| ICC.Sample.Size help page example: ICC 0.80 vs 0.60, k = 2, α = 0.05 two-sided, power 80% | 49 |
| kappaSize help page example: κ0 = 0.4, κ1 = 0.6, prevalence 0.30, α = 0.05, power 80% | 191 |

## 3. Does the n really give the promised power?

**ICC (Walter et al. 1998).** For every one of the 1,480 cases, the exact power of the one-way ANOVA F test was computed at the calculated n.
- Median exact power: 0.822 (one-sided) and 0.830 (two-sided) when the target is 0.80; 0.908 and 0.910 when the target is 0.90.
- 1,471 of 1,480 cases reach the target power or come within 0.02 of it. All 663 cases with n ≥ 20 do.
- The 9 cases more than 0.02 below target all have n ≤ 8. The page shows a warning when this test gives fewer than 20 subjects.

**Kappa (Donner & Eliasziw 1992), 2 raters.** 20,000 simulated studies for each of 8 scenarios, analysed with the goodness-of-fit chi-square test:

| κ0 | κ1 | prevalence | n | simulated power (target 0.80) | simulated type I error (target 0.05) |
|---:|---:|---:|---:|---:|---:|
| 0.4 | 0.6 | 0.3 | 191 | 0.814 | 0.053 |
| 0.6 | 0.8 | 0.5 | 126 | 0.866 | 0.055 |
| 0.2 | 0.5 | 0.2 | 110 | 0.774 | 0.050 |
| 0.5 | 0.7 | 0.1 | 380 | 0.800 | 0.058 |
| 0.7 | 0.9 | 0.3 | 119 | 0.894 | 0.050 |
| 0.0 | 0.5 | 0.5 | 32 | 0.827 | 0.049 |
| 0.4 | 0.6 | 0.5 | 165 | 0.810 | 0.051 |
| 0.6 | 0.8 | 0.2 | 192 | 0.841 | 0.059 |

Monte Carlo standard error ≈ 0.003. The method is a large-sample approximation, so power is close to, not exactly, the target.

**Prevalence and diagnostic accuracy** use closed formulas (the Wald confidence interval has exactly the requested half-width at the expected value), so no simulation is needed.

## 4. Recruitment plan in a small population (added 18 December 2026)

A review found that with a population of 100, 30% expected non-response and 77 required responses, the page told the user to invite 110 people. The arithmetic (77 / 0.70) was right, but you cannot invite more people than exist. The page now flags such plans, shows what inviting everyone would give, and offers no paragraph to paste.

| Check | Cases | Failures |
|---|---:|---:|
| The plan is flagged exactly when the number to invite is larger than the population (7,606 flagged plans) | 17,640 | 0 |
| For every flagged plan, the expected responses are below the required n | 7,606 | 0 |
| The reachable margin of error shown in the warning, when entered, gives a plan that fits | 5,541 | 0 |

The three scenarios from the review (prevalence 30%, ±5 points, 95%):

| Population | Non-response | Page shows |
|---:|---:|---|
| 100 | 30% | 77 responses needed, about 70 expected if all 100 are invited, response rate of at least 77% required; no number to invite, no paragraph |
| 100 | 20% | 77 responses, 97 to invite |
| not given | 10% | 323 responses, 359 to invite |

## How to reproduce

```
Rscript validation/reference-values.R   # writes the reference CSV files to validation/reference/
node validation/compare.js              # compares the calculator with them, prints ALL CHECKS PASSED
```
