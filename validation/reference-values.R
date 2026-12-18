# Reference values used by validation/compare.js (run in R 4.5.3, 18 Dec 2026).
# CRAN was not reachable from the machine that built this tool, so each R package's sample-size
# code is reproduced here line by line from its published source:
#   presize (prec_prop, prec_sens, prec_spec, prec_icc), kappaSize 1.2 (PowerBinary),
#   ICC.Sample.Size 1.0 (calculateIccSampleSize).
# To compare with the installed packages themselves, run check-with-R-packages.R.
dir.create("validation/reference", recursive = TRUE, showWarnings = FALSE)

## presize::prec_prop (wald) + finite population correction (classic form)
ref_prev <- function(p, d, conf, N = NA, deff = 1) {
  z <- qnorm(1 - (1 - conf) / 2)
  n0 <- p * (1 - p) / (d / z)^2
  nd <- n0 * deff
  n  <- if (is.na(N)) nd else (N * nd) / (N + nd - 1)
  c(n0raw = n0, nraw = n, n = ceiling(n))
}
g1 <- expand.grid(p = c(.01,.05,.1,.2,.3,.5,.7,.9), d = c(.005,.01,.02,.03,.05,.1),
                  conf = c(.90,.95,.99), N = c(NA, 500, 5000), deff = c(1, 1.5, 2))
g1 <- cbind(g1, t(mapply(ref_prev, g1$p, g1$d, g1$conf, g1$N, g1$deff)))
write.csv(g1, "validation/reference/ref_prevalence.csv", row.names = FALSE)

## presize::prec_sens / prec_spec (wald): ntot = n / prev and n / (1 - prev)
ref_diag <- function(se, sp, prev, dse, dsp, conf) {
  z <- qnorm(1 - (1 - conf) / 2)
  nse <- se * (1 - se) / (dse / z)^2 / prev
  nsp <- sp * (1 - sp) / (dsp / z)^2 / (1 - prev)
  c(nSeRaw = nse, nSpRaw = nsp, n = max(ceiling(nse), ceiling(nsp)))
}
g2 <- expand.grid(se = c(.6,.7,.8,.9,.95,.99), sp = c(.6,.8,.9,.99), prev = c(.05,.1,.2,.3,.5),
                  dse = c(.03,.05,.1), dsp = c(.03,.05,.1), conf = c(.90,.95,.99))
g2 <- cbind(g2, t(mapply(ref_diag, g2$se, g2$sp, g2$prev, g2$dse, g2$dsp, g2$conf)))
write.csv(g2, "validation/reference/ref_diagnostic.csv", row.names = FALSE)

## kappaSize::PowerBinary: cell probabilities exactly as typed in the package source
kcells <- function(r, p, raters) switch(as.character(raters),
  "2" = c((1-p)^2 + r*p*(1-p), 2*(1-r)*p*(1-p), p^2 + r*p*(1-p)),
  "3" = c((1-p)^3 + p*r*((1-p)^2 + (1-p)), 3*p*(1-r)*(1-p)^2, 3*p^2*(1-p)*(1-r), p^3 + r*p*(1-p^2)),
  "4" = c(p^4 -r*p^4 -4*p^3 +4*r*p^3 +6*p^2 -6*r*p^2 -4*p +3*r*p +1,
          (4*(1-3*p-r+3*r*p+3*p^2-3*r*p^2-p^3+r*p^3))*p,
          -(6*(-1+r+2*p-2*r*p-p^2+r*p^2))*p^2, (4*(1-r-p+r*p))*p^3, -(-p^3-r+r*p^3)*p),
  "5" = c(-p^5+r*p^5+5*p^4-5*r*p^4+10*r*p^3-10*p^3-10*r*p^2+10*p^2+4*r*p-5*p+1,
          -(5*(-1+4*p+r-4*r*p-6*p^2+6*r*p^2+4*p^3-4*r*p^3-p^4+r*p^4))*p,
          (10*(1-r-3*p+3*r*p+3*p^2-3*r*p^2-p^3+r*p^3))*p^2,
          -(10*(-1+r+2*p-2*r*p-p^2+r*p^2))*p^3, (5*(1-r-p+r*p))*p^4, -(-p^4-r+r*p^4)*p),
  "6" = c(p^6-r*p^6+6*r*p^5-6*p^5-15*r*p^4+15*p^4+20*r*p^3-20*p^3-15*r*p^2+15*p^2+5*r*p-6*p+1,
          (6*(1-5*p-r+5*r*p+10*p^2-10*r*p^2-10*p^3+10*r*p^3+5*p^4-5*r*p^4-p^5+r*p^5))*p,
          -(15*(-1+r+4*p-4*r*p-6*p^2+6*r*p^2+4*p^3-4*r*p^3-p^4+r*p^4))*p^2,
          (20*(1-r-3*p+3*r*p+3*p^2-3*r*p^2-p^3+r*p^3))*p^3,
          -(15*(-1+r+2*p-2*r*p-p^2+r*p^2))*p^4, (6*(1-r-p+r*p))*p^5, -(-p^5-r+r*p^5)*p))
# kappaSize's own non-centrality search (.hichi / .powchi)
hichi <- function(chival, df, conf) {
  uc <- c(chival, 2*chival, 3*chival); llim <- (1-conf)/2
  while (pchisq(chival, df, uc[1]) < llim) uc <- c(uc[1]/4, uc[1], uc[3])
  while (pchisq(chival, df, uc[3]) > llim) uc <- c(uc[1], uc[3], uc[3] + chival)
  diff <- 1; lcdf <- 100
  while (diff > .00001) {
    if (pchisq(chival, df, uc[2]) < llim) uc <- c(uc[1], (uc[1]+uc[2])/2, uc[2])
    else uc <- c(uc[2], (uc[2]+uc[3])/2, uc[3])
    diff <- abs(pchisq(chival, df, uc[2]) - llim); lcdf <- llim
  }
  c(uc[2], lcdf)
}
powchi <- function(df, alpha, power) hichi(qchisq(1-alpha, df), df, 1-(1-power)*2)
ref_kappa <- function(k0, k1, p, raters, alpha, power) {
  P1 <- kcells(k1, p, raters); P0 <- kcells(k0, p, raters)
  s <- sum((P1 - P0)^2 / P0)
  lam_pkg <- powchi(1, alpha, power)[1]
  lam_exact <- uniroot(function(l) pchisq(qchisq(1-alpha, 1), 1, l) - (1-power), c(1e-6, 200), tol = 1e-12)$root
  c(nraw_pkg = lam_pkg / s, n_pkg = ceiling(lam_pkg / s), nraw_exact = lam_exact / s, n_exact = ceiling(lam_exact / s),
    cellsum_err = abs(sum(P0) - 1))
}
g3 <- expand.grid(k0 = c(0, .2, .4, .5, .6, .7, .8), k1 = c(.3, .5, .6, .7, .8, .9), p = c(.1, .2, .3, .5, .7),
                  raters = 2:6, alpha = c(.05, .01, .1), power = c(.8, .9))
g3 <- g3[g3$k1 > g3$k0, ]
g3 <- cbind(g3, t(mapply(ref_kappa, g3$k0, g3$k1, g3$p, g3$raters, g3$alpha, g3$power)))
write.csv(g3, "validation/reference/ref_kappa.csv", row.names = FALSE)

## ICC.Sample.Size::calculateIccSampleSize, plus the exact power of the one-way ANOVA F test at that n
ref_icct <- function(p, p0, k, alpha, tails, power) {
  if (tails == 2) zAlpha <- qnorm(1 - alpha/2)
  if (tails == 1) zAlpha <- qnorm(1 - alpha)
  Fp <- (1 + (k-1)*p)/(1-p); Fp0 <- (1 + (k-1)*p0)/(1-p0)
  Nraw <- (1 + (2*(zAlpha + qnorm(power))^2*k)/((log(Fp/Fp0))^2*(k-1)))
  N <- ceiling(Nraw)
  df1 <- N - 1; df2 <- N*(k-1)
  crit <- qf(1 - alpha/tails, df1, df2)
  c(nraw = Nraw, n = N, exact_power = 1 - pf(crit * Fp0 / Fp, df1, df2))
}
g4 <- expand.grid(p = c(.5, .6, .7, .8, .85, .9, .95), p0 = c(0, .3, .5, .6, .7, .75, .8, .9), k = c(2, 3, 4, 5, 10),
                  alpha = c(.05, .01), tails = c(1, 2), power = c(.8, .9))
g4 <- g4[g4$p > g4$p0, ]
g4 <- cbind(g4, t(mapply(ref_icct, g4$p, g4$p0, g4$k, g4$alpha, g4$tails, g4$power)))
g4$ok <- g4$exact_power >= g4$power - 0.02
write.csv(g4, "validation/reference/ref_icc_test.csv", row.names = FALSE)

## presize::prec_icc (Bonett 2002, +5*rho for k = 2 and rho >= 0.7)
ref_iccp <- function(rho, k, w, conf) {
  z <- qnorm(1 - (1 - conf)/2); z2 <- z*z
  n <- 8 * z2 * (1 - rho)^2 * (1 + (k - 1) * rho)^2 / (k * (k - 1) * w^2) + 1
  n <- n + (k == 2 & rho >= 0.7) * 5 * rho
  c(nraw = n, n = ceiling(n))
}
g5 <- expand.grid(rho = c(.3, .5, .6, .7, .75, .8, .85, .9, .95), k = c(2, 3, 4, 5, 10), w = c(.05, .1, .15, .2, .3), conf = c(.9, .95, .99))
g5 <- cbind(g5, t(mapply(ref_iccp, g5$rho, g5$k, g5$w, g5$conf)))
write.csv(g5, "validation/reference/ref_icc_ci.csv", row.names = FALSE)

## qnorm reference values
pq <- c(1e-12, 1e-6, .001, .005, .01, .025, .05, .1, .2, .3, .4, .5, .6, .7, .8, .85, .9, .95, .975, .99, .995, .999, 1 - 1e-6)
write.csv(data.frame(p = sprintf("%.17g", pq), q = sprintf("%.17g", qnorm(pq))), "validation/reference/ref_qnorm.csv", row.names = FALSE)

## Simulated power of the Donner-Eliasziw goodness-of-fit test (2 raters) at the calculated n
set.seed(20261218)
near <- function(a, b) abs(a - b) < 1e-9
sim_one <- function(k0, k1, p, alpha = .05, power = .8, reps = 20000) {
  n <- g3$n_pkg[near(g3$k0, k0) & near(g3$k1, k1) & near(g3$p, p) & g3$raters == 2 & near(g3$alpha, alpha) & near(g3$power, power)]
  crit <- qchisq(1 - alpha, 1)
  test <- function(kappa_true) {
    X <- rmultinom(reps, n, kcells(kappa_true, p, 2))     # both no, disagree, both yes
    pihat <- (2 * X[3, ] + X[2, ]) / (2 * n)
    E <- rbind(n * ((1-pihat)^2 + k0*pihat*(1-pihat)), n * 2*(1-k0)*pihat*(1-pihat), n * (pihat^2 + k0*pihat*(1-pihat)))
    mean(colSums((X - E)^2 / E) > crit, na.rm = TRUE)
  }
  c(k0 = k0, k1 = k1, p = p, n = n, sim_power = test(k1), sim_type1 = test(k0))
}
scen <- rbind(c(.4,.6,.3), c(.6,.8,.5), c(.2,.5,.2), c(.5,.7,.1), c(.7,.9,.3), c(0,.5,.5), c(.4,.6,.5), c(.6,.8,.2))
ks <- as.data.frame(t(apply(scen, 1, function(s) sim_one(s[1], s[2], s[3]))))
ks$mc_se <- sqrt(.8 * .2 / 20000)
write.csv(ks, "validation/reference/sim_kappa_power.csv", row.names = FALSE)
