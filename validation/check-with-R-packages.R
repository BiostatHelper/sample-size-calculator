# Compare the BiostatHelper Sample Size Calculator with the original R packages.
# Open R or RStudio, then run:  source("check-with-R-packages.R")
# The "calculator" column holds the numbers the web page shows for the same inputs.

pkgs <- c("presize", "kappaSize", "ICC.Sample.Size")
missing <- pkgs[!pkgs %in% rownames(installed.packages())]
if (length(missing) > 0) install.packages(missing)
library(presize); library(kappaSize); library(ICC.Sample.Size)

rows <- list()
add <- function(design, inputs, calculator, expr) {
  r <- tryCatch(expr, error = function(e) { message(design, ": ", conditionMessage(e)); NA })
  rows[[length(rows) + 1]] <<- data.frame(design = design, inputs = inputs, calculator = calculator,
                                         r_package = r, match = isTRUE(calculator == r))
}

# 1. Prevalence: presize::prec_prop, Wald method (conf.width = 2 x precision)
add("Prevalence", "p=30%, d=+-5, 95%", 323, ceiling(prec_prop(p = .30, conf.width = .10, method = "wald")$n))
add("Prevalence", "p=50%, d=+-5, 95%", 385, ceiling(prec_prop(p = .50, conf.width = .10, method = "wald")$n))
add("Prevalence", "p=8%, d=+-2, 99%", 1221, ceiling(prec_prop(p = .08, conf.width = .04, conf.level = .99, method = "wald")$n))

# 2. Diagnostic accuracy (Buderer): presize::prec_sens / prec_spec, total sample = ntot
add("Sensitivity", "Se=90%, prev=20%, d=+-5, 95%", 692, ceiling(prec_sens(sens = .90, prev = .20, conf.width = .10, method = "wald")$ntot))
add("Specificity", "Sp=85%, prev=20%, d=+-5, 95%", 245, ceiling(prec_spec(spec = .85, prev = .20, conf.width = .10, method = "wald")$ntot))
add("Sensitivity", "Se=80%, prev=10%, d=+-7, 90%", 884, ceiling(prec_sens(sens = .80, prev = .10, conf.width = .14, conf.level = .90, method = "wald")$ntot))
add("Specificity", "Sp=95%, prev=10%, d=+-3, 90%", 159, ceiling(prec_spec(spec = .95, prev = .10, conf.width = .06, conf.level = .90, method = "wald")$ntot))

# 3. Kappa, yes/no rating: kappaSize::PowerBinary
add("Kappa", "k0=.4, k1=.6, p=.3, 2 raters", 191, ceiling(PowerBinary(kappa0 = .4, kappa1 = .6, props = .3, raters = 2, alpha = .05, power = .80)$N))
add("Kappa", "k0=.6, k1=.8, p=.5, 3 raters", 74, ceiling(PowerBinary(kappa0 = .6, kappa1 = .8, props = .5, raters = 3, alpha = .05, power = .80)$N))
add("Kappa", "k0=.2, k1=.5, p=.2, 4 raters, a=.01, power=.9", 83, ceiling(PowerBinary(kappa0 = .2, kappa1 = .5, props = .2, raters = 4, alpha = .01, power = .90)$N))

# 4a. ICC, hypothesis test (Walter et al. 1998): ICC.Sample.Size::calculateIccSampleSize
add("ICC test", "ICC=.8 vs .6, k=2, two-sided", 49, calculateIccSampleSize(p = .8, p0 = .6, k = 2, alpha = .05, tails = 2, power = .80)[[1]]$N)
add("ICC test", "ICC=.9 vs .75, k=3, one-sided, power=.9", 26, calculateIccSampleSize(p = .9, p0 = .75, k = 3, alpha = .05, tails = 1, power = .90)[[1]]$N)

# 4b. ICC, precision (Bonett 2002): presize::prec_icc
add("ICC precision", "ICC=.85, k=4, width=.20, 95%", 20, prec_icc(rho = .85, k = 4, conf.width = .20)$n)
add("ICC precision", "ICC=.80, k=2, width=.20, 95%", 55, prec_icc(rho = .80, k = 2, conf.width = .20)$n)
add("ICC precision", "ICC=.60, k=3, width=.30, 90%", 33, prec_icc(rho = .60, k = 3, conf.width = .30, conf.level = .90)$n)

res <- do.call(rbind, rows)
print(res, row.names = FALSE)
cat(if (all(res$match)) "\nALL MATCH\n" else "\nSOME ROWS DIFFER (see above)\n")
