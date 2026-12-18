# Free Sample Size Calculator: Diagnostic Accuracy, Kappa, ICC, Prevalence

**👉 Open the calculator: https://biostathelper.github.io/sample-size-calculator/**

A free, browser-based sample size calculator for four study designs that G*Power does not cover. For each one you get:

- the minimum sample size (and the number to recruit after dropout),
- every step of the calculation,
- a **ready-to-paste paragraph with references** for your ethics application, protocol or thesis.

No sign-up. Nothing you type leaves your browser.

| Design | Typical question | Method | Same result as (R) |
|---|---|---|---|
| Prevalence | "How common is burnout among nurses?" | Lwanga & Lemeshow (1991), optional design effect and finite population correction | `presize::prec_prop(method = "wald")` |
| Diagnostic accuracy | "How sensitive and specific is this screening scale?" | Buderer (1996) | `presize::prec_sens()`, `prec_spec()` |
| Kappa for inter-rater agreement (yes/no, 2–6 raters; Cohen's kappa when there are two) | "Do two radiologists agree?" | Donner & Eliasziw (1992) | `kappaSize::PowerBinary()` |
| ICC | "Is this measurement reliable (test-retest, inter-rater)?" | Walter, Eliasziw & Donner (1998); Bonett (2002) | `ICC.Sample.Size::calculateIccSampleSize()`, `presize::prec_icc()` |

## Is it correct?

Yes, and you can check it. The calculator gives exactly the same n as the R code of these packages in **all 10,741 test cases**, and the achieved power was checked with exact calculations and simulations. Details: [VALIDATION.md](VALIDATION.md). To check it on your own computer, run [`validation/check-with-R-packages.R`](validation/check-with-R-packages.R) in R.

## Small populations

If you enter a population size, the calculator checks that the plan fits: it never tells you to invite more people than the population holds. When the expected non-response makes the target impossible, it shows what inviting everyone would give and does not offer a paragraph to paste.

## Share a calculation

Every input is saved in the page address. Press **Copy link to this calculation** and send the link to your supervisor or co-author.

## References

- Bonett, D. G. (2002). Sample size requirements for estimating intraclass correlations with desired precision. *Statistics in Medicine, 21*(9), 1331–1335. https://doi.org/10.1002/sim.1108
- Buderer, N. M. (1996). Statistical methodology: I. Incorporating the prevalence of disease into the sample size calculation for sensitivity and specificity. *Academic Emergency Medicine, 3*(9), 895–900. https://doi.org/10.1111/j.1553-2712.1996.tb03538.x
- Donner, A., & Eliasziw, M. (1992). A goodness-of-fit approach to inference procedures for the kappa statistic. *Statistics in Medicine, 11*(11), 1511–1519. https://doi.org/10.1002/sim.4780111109
- Lwanga, S. K., & Lemeshow, S. (1991). *Sample size determination in health studies: A practical manual.* World Health Organization.
- Rotondi, M. A. (2018). *kappaSize: Sample size estimation functions for studies of interobserver agreement* (Version 1.2) [R package]. https://doi.org/10.32614/CRAN.package.kappaSize
- Walter, S. D., Eliasziw, M., & Donner, A. (1998). Sample size and optimal designs for reliability studies. *Statistics in Medicine, 17*(1), 101–110.

## More free stats help

- 📄 [Which statistical test should I use? (free 1-page PDF)](https://shopifea.gumroad.com/l/free-which-statistical-test?utm_source=github)
- 💻 [Free R scripts that also write the APA results sentence](https://github.com/BiostatHelper/free-stats-r-examples)
- 🧭 [All free resources](https://github.com/BiostatHelper)
- 🌐 [My website: free downloads and study guides](https://biostathelper.github.io/)

Made by **[BiostatHelper](https://biostathelper.github.io/)**, a biostatistics lecturer who answers stats questions on Reddit as [u/joserco](https://www.reddit.com/user/joserco/).

⭐ If this saved you time, star the repo. It helps other students find it.

## License

MIT. Use it, share it, adapt it. This tool is for planning and teaching; it does not replace advice from your supervisor or a statistician.
