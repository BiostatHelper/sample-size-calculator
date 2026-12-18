/*!
 * BiostatHelper Sample Size Calculator - core formulas
 * https://github.com/BiostatHelper/sample-size-calculator
 * MIT License. Every formula is checked in validation/ (see VALIDATION.md).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SS = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Normal distribution ----------
  // Inverse normal CDF: Wichura (1988) algorithm AS 241 (PPND16), the method used by R's qnorm().
  function qnorm(p) {
    if (!(p > 0 && p < 1)) {
      if (p === 0) return -Infinity;
      if (p === 1) return Infinity;
      return NaN;
    }
    var q = p - 0.5, r, val;
    if (Math.abs(q) <= 0.425) {
      r = 0.180625 - q * q;
      return q * (((((((r * 2509.0809287301226727 + 33430.575583588128105) * r + 67265.770927008700853) * r +
        45921.953931549871457) * r + 13731.693765509461125) * r + 1971.5909503065514427) * r +
        133.14166789178437745) * r + 3.387132872796366608) /
        (((((((r * 5226.495278852545925 + 28729.085735721942674) * r + 39307.89580009271061) * r +
        21213.794301586595867) * r + 5394.1960214247511077) * r + 687.1870074920579083) * r +
        42.313330701600911252) * r + 1.0);
    }
    r = q < 0 ? p : 1 - p;
    r = Math.sqrt(-Math.log(r));
    if (r <= 5) {
      r -= 1.6;
      val = (((((((r * 7.7454501427834140764e-4 + 0.0227238449892691845833) * r + 0.24178072517745061177) * r +
        1.27045825245236838258) * r + 3.64784832476320460504) * r + 5.7694972214606914055) * r +
        4.6303378461565452959) * r + 1.42343711074968357734) /
        (((((((r * 1.05075007164441684324e-9 + 5.475938084995344946e-4) * r + 0.0151986665636164571966) * r +
        0.14810397642748007459) * r + 0.68976733498510000455) * r + 1.6763848301838038494) * r +
        2.05319162663775882187) * r + 1.0);
    } else {
      r -= 5;
      val = (((((((r * 2.01033439929228813265e-7 + 2.71155556874348757815e-5) * r + 0.0012426609473880784386) * r +
        0.026532189526576123093) * r + 0.29656057182850489123) * r + 1.7848265399172913358) * r +
        5.4637849111641143699) * r + 6.6579046435011037772) /
        (((((((r * 2.04426310338993978564e-15 + 1.4215117583164458887e-7) * r + 1.8463183175100546818e-5) * r +
        7.868691311456132591e-4) * r + 0.0148753612908506148525) * r + 0.13692988092273580531) * r +
        0.59983220655588793769) * r + 1.0);
    }
    return q < 0 ? -val : val;
  }

  // Normal CDF: Marsaglia (2004) series, absolute error below 1e-15 for |x| <= 8.5.
  function pnorm(x) {
    if (x < -8.5) return 0;
    if (x > 8.5) return 1;
    var s = x, t = 0, b = x, q = x * x, i = 1;
    while (s !== t) { t = s; i += 2; b *= q / i; s = t + b; }
    return 0.5 + s * Math.exp(-0.5 * q - 0.91893853320467274178);
  }

  // Round up to a whole number. The tiny tolerance stops values like 100.0000000001
  // (floating point noise) from becoming 101.
  function roundUp(x) { return Math.ceil(x - 1e-9); }

  // Inflate a sample size for expected dropout / non-response (in %): n / (1 - r).
  function inflate(n, dropoutPct) {
    if (!dropoutPct || dropoutPct <= 0) return n;
    return roundUp(n / (1 - dropoutPct / 100));
  }

  function zTwoSided(conf) { return qnorm(1 - (1 - conf) / 2); }

  function choose(n, k) {
    var c = 1;
    for (var i = 1; i <= k; i++) c = c * (n - k + i) / i;
    return c;
  }

  // ---------- 1. Prevalence (single proportion with absolute precision) ----------
  // n0 = z^2 p (1-p) / d^2  (Lwanga & Lemeshow 1991); same as presize::prec_prop(method = "wald").
  // Optional design effect (n0 * deff) and finite population correction n = n' / (1 + (n' - 1) / N).
  function prevalence(o) {
    var z = zTwoSided(o.conf);
    var n0raw = z * z * o.p * (1 - o.p) / (o.d * o.d);
    var deff = o.deff && o.deff > 0 ? o.deff : 1;
    var nDeffRaw = n0raw * deff;
    var useFpc = o.N && o.N > 0;
    var nRaw = useFpc ? nDeffRaw / (1 + (nDeffRaw - 1) / o.N) : nDeffRaw;
    return {
      z: z, n0raw: n0raw, n0: roundUp(n0raw), deff: deff,
      nDeffRaw: nDeffRaw, nDeff: roundUp(nDeffRaw), fpc: !!useFpc,
      nRaw: nRaw, n: roundUp(nRaw)
    };
  }

  // Recruitment plan for a prevalence survey: how many people to invite after non-response,
  // with a feasibility check when the population is finite. You cannot invite more people than
  // exist: if n / (1 - non-response) is larger than N, the plan is flagged as not feasible and
  // the function reports what inviting everyone would give instead.
  function prevalencePlan(o) {
    var r = prevalence(o);
    var nr = o.nonresponsePct > 0 ? o.nonresponsePct : 0;
    var invite = inflate(r.n, nr);
    var plan = { calc: r, invite: invite, feasible: true, census: !!(r.fpc && invite === o.N) };
    if (r.fpc && invite > o.N) {
      var expected = o.N * (1 - nr / 100);          // responses expected if everyone is invited
      var m = Math.floor(expected + 1e-9);
      plan.feasible = false;
      plan.census = false;
      plan.expectedResponses = expected;
      plan.neededResponseRate = r.n / o.N;          // response rate that would reach n
      plan.reachableMargin = null;                  // margin of error with m responses out of N
      if (o.N > 1 && m >= 2) {
        // inverse of the sample size formula above (design effect and finite population included)
        plan.reachableMargin = r.z * Math.sqrt(o.p * (1 - o.p) * r.deff * (o.N - m) / (m * (o.N - 1)));
      }
    }
    return plan;
  }

  // ---------- 2. Diagnostic accuracy: sensitivity and specificity (Buderer 1996) ----------
  // cases needed     = z^2 Se (1-Se) / dSe^2 ; total for sensitivity = cases / prevalence
  // non-cases needed = z^2 Sp (1-Sp) / dSp^2 ; total for specificity = non-cases / (1 - prevalence)
  // Same as presize::prec_sens / prec_spec (method = "wald"), ntot.
  function diagnostic(o) {
    var z = zTwoSided(o.conf);
    var casesRaw = z * z * o.se * (1 - o.se) / (o.dSe * o.dSe);
    var nonRaw = z * z * o.sp * (1 - o.sp) / (o.dSp * o.dSp);
    var nSeRaw = casesRaw / o.prev;
    var nSpRaw = nonRaw / (1 - o.prev);
    var nSe = roundUp(nSeRaw), nSp = roundUp(nSpRaw);
    var n = Math.max(nSe, nSp);
    return {
      z: z, casesRaw: casesRaw, cases: roundUp(casesRaw), nonRaw: nonRaw, non: roundUp(nonRaw),
      nSeRaw: nSeRaw, nSe: nSe, nSpRaw: nSpRaw, nSp: nSp, n: n,
      driver: nSe >= nSp ? 'sensitivity' : 'specificity',
      expCases: n * o.prev, expNon: n * (1 - o.prev)
    };
  }

  // ---------- 3. Kappa for inter-rater agreement, binary rating, 2-6 raters (Donner & Eliasziw 1992) ----------
  // Same method as kappaSize::PowerBinary. Under the common-correlation model, the probability
  // that j of the m raters say "positive" is
  //   P_j(kappa) = (1 - kappa) C(m,j) p^j (1-p)^(m-j) + kappa [ (1-p) if j = 0 ; p if j = m ; else 0 ].
  // N = lambda / sum_j (P_j(kappa1) - P_j(kappa0))^2 / P_j(kappa0),
  // where lambda is the non-centrality of a 1-df chi-square test at level alpha with the wanted power.
  function kappaCellProbs(kappa, p, m) {
    var out = [];
    for (var j = 0; j <= m; j++) {
      var base = choose(m, j) * Math.pow(p, j) * Math.pow(1 - p, m - j);
      var extra = j === 0 ? (1 - p) : (j === m ? p : 0);
      out.push((1 - kappa) * base + kappa * extra);
    }
    return out;
  }

  // Non-centrality lambda so that a 1-df chi-square test with critical value qchisq(1-alpha, 1)
  // has the wanted power: P(|Z + sqrt(lambda)| > z_{1-alpha/2}) = power.
  function chisq1Ncp(alpha, power) {
    var z = qnorm(1 - alpha / 2);
    var lo = 0, hi = 50;
    for (var i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      var pw = pnorm(mid - z) + pnorm(-mid - z);
      if (pw < power) lo = mid; else hi = mid;
    }
    var s = (lo + hi) / 2;
    return s * s;
  }

  // The same search kappaSize uses (.powchi / .hichi): bisection on the non-centrality until the
  // chi-square CDF is within 1e-5 of (1 - power). For 1 df, pchisq(c, 1, ncp) =
  // pnorm(sqrt(c) - sqrt(ncp)) - pnorm(-sqrt(c) - sqrt(ncp)). Using it makes this page print
  // exactly the n that kappaSize::PowerBinary prints (the exact root can differ by 1 subject).
  function kappaSizeNcp(alpha, power) {
    var z = qnorm(1 - alpha / 2), chival = z * z, sc = z;
    function cdf(ncp) { var s = Math.sqrt(ncp); return pnorm(sc - s) - pnorm(-sc - s); }
    var conf = 1 - (1 - power) * 2, llim = (1 - conf) / 2;
    var uc = [chival, 2 * chival, 3 * chival], guard = 0;
    while (cdf(uc[0]) < llim && guard++ < 200) uc = [uc[0] / 4, uc[0], uc[2]];
    while (cdf(uc[2]) > llim && guard++ < 400) uc = [uc[0], uc[2], uc[2] + chival];
    var diff = 1;
    while (diff > 0.00001 && guard++ < 1000) {
      if (cdf(uc[1]) < llim) uc = [uc[0], (uc[0] + uc[1]) / 2, uc[1]];
      else uc = [uc[1], (uc[1] + uc[2]) / 2, uc[2]];
      diff = Math.abs(cdf(uc[1]) - llim);
    }
    return uc[1];
  }

  function kappa(o) {
    var m = o.raters || 2;
    var P0 = kappaCellProbs(o.k0, o.p, m), P1 = kappaCellProbs(o.k1, o.p, m);
    var sum = 0;
    for (var j = 0; j <= m; j++) sum += Math.pow(P1[j] - P0[j], 2) / P0[j];
    var lambda = kappaSizeNcp(o.alpha, o.power);
    var nRaw = lambda / sum;
    var lambdaExact = chisq1Ncp(o.alpha, o.power);
    return {
      lambda: lambda, sum: sum, nRaw: nRaw, n: Math.ceil(nRaw), P0: P0, P1: P1,
      lambdaExact: lambdaExact, nExact: roundUp(lambdaExact / sum),
      lowCount: Math.min(o.p, 1 - o.p) * nRaw < 5
    };
  }

  // ---------- 4a. ICC, hypothesis test (Walter, Eliasziw & Donner 1998) ----------
  // Same formula as ICC.Sample.Size::calculateIccSampleSize:
  // N = 1 + 2 (z_alpha + z_beta)^2 k / [ (ln(F1/F0))^2 (k-1) ],  F = (1 + (k-1) rho) / (1 - rho)
  function iccTest(o) {
    var zA = o.tails === 1 ? qnorm(1 - o.alpha) : qnorm(1 - o.alpha / 2);
    var zB = qnorm(o.power);
    var F1 = (1 + (o.k - 1) * o.r1) / (1 - o.r1);
    var F0 = (1 + (o.k - 1) * o.r0) / (1 - o.r0);
    var lnC = Math.log(F1 / F0);
    var nRaw = 1 + 2 * Math.pow(zA + zB, 2) * o.k / (lnC * lnC * (o.k - 1));
    var n = roundUp(nRaw);
    return { zA: zA, zB: zB, F1: F1, F0: F0, nRaw: nRaw, n: n, ratings: n * o.k };
  }

  // ---------- 4b. ICC, precision / confidence interval width (Bonett 2002) ----------
  // Same as presize::prec_icc: n = 8 z^2 (1-rho)^2 (1+(k-1)rho)^2 / (k (k-1) w^2) + 1,
  // plus 5*rho when k = 2 and rho >= 0.7 (Bonett's adjustment). w = full width of the CI.
  function iccPrecision(o) {
    var z = zTwoSided(o.conf);
    var nRaw = 8 * z * z * Math.pow(1 - o.rho, 2) * Math.pow(1 + (o.k - 1) * o.rho, 2) /
      (o.k * (o.k - 1) * o.width * o.width) + 1;
    var adj = (o.k === 2 && o.rho >= 0.7) ? 5 * o.rho : 0;
    var n = roundUp(nRaw + adj);
    return { z: z, nRaw: nRaw, adj: adj, n: n, ratings: n * o.k };
  }

  return {
    qnorm: qnorm, pnorm: pnorm, roundUp: roundUp, inflate: inflate,
    prevalence: prevalence, prevalencePlan: prevalencePlan, diagnostic: diagnostic,
    kappaCellProbs: kappaCellProbs, chisq1Ncp: chisq1Ncp, kappaSizeNcp: kappaSizeNcp, kappa: kappa,
    iccTest: iccTest, iccPrecision: iccPrecision
  };
}));
