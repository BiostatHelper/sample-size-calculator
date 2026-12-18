// Compares calc.js with the R reference values in validation/reference/*.csv.
// Run from the repository root:  node validation/compare.js
'use strict';
var fs = require('fs'), path = require('path');
var SS = require(path.join(__dirname, '..', 'calc.js'));

function readCsv(name) {
  var lines = fs.readFileSync(path.join(__dirname, 'reference', name), 'utf8').trim().split(/\r?\n/);
  var head = lines.shift().split(',').map(function (h) { return h.replace(/"/g, ''); });
  return lines.map(function (l) {
    var cells = l.split(','), o = {};
    head.forEach(function (h, i) { var v = cells[i].replace(/"/g, ''); o[h] = v === 'NA' ? null : Number(v); });
    return o;
  });
}
function relDiff(a, b) { return Math.abs(a - b) / Math.max(1e-12, Math.abs(b)); }

var report = [], allOk = true;
function check(name, rows, fn) {
  var mismatch = [], maxRel = 0;
  rows.forEach(function (r) {
    var res = fn(r);
    if (res.raw !== undefined) maxRel = Math.max(maxRel, relDiff(res.raw, res.refRaw));
    if (res.n !== res.refN) mismatch.push(r);
  });
  var ok = mismatch.length === 0;
  if (!ok) allOk = false;
  report.push({ test: name, rows: rows.length, mismatches: mismatch.length, maxRelDiffRaw: maxRel });
  if (!ok) console.log(name, 'mismatches:', JSON.stringify(mismatch.slice(0, 5)));
}

// qnorm
var qn = readCsv('ref_qnorm.csv'), qmax = 0;
qn.forEach(function (r) { qmax = Math.max(qmax, Math.abs(SS.qnorm(r.p) - r.q)); });
report.push({ test: 'qnorm vs R qnorm()', rows: qn.length, mismatches: qmax < 1e-12 ? 0 : 1, maxAbsDiff: qmax });
if (qmax >= 1e-12) allOk = false;

check('Prevalence vs presize::prec_prop (wald) + FPC', readCsv('ref_prevalence.csv'), function (r) {
  var o = SS.prevalence({ p: r.p, d: r.d, conf: r.conf, N: r.N, deff: r.deff });
  return { n: o.n, refN: r.n, raw: o.nRaw, refRaw: r.nraw };
});
check('Diagnostic vs presize::prec_sens/prec_spec (wald)', readCsv('ref_diagnostic.csv'), function (r) {
  var o = SS.diagnostic({ se: r.se, sp: r.sp, prev: r.prev, dSe: r.dse, dSp: r.dsp, conf: r.conf });
  return { n: o.n, refN: r.n, raw: o.nSeRaw, refRaw: r.nSeRaw };
});
var kap = readCsv('ref_kappa.csv');
function kres(r) { return SS.kappa({ k0: r.k0, k1: r.k1, p: r.p, raters: r.raters, alpha: r.alpha, power: r.power }); }
check('Kappa vs kappaSize::PowerBinary (as the package prints it)', kap, function (r) {
  var o = kres(r);
  return { n: o.n, refN: r.n_pkg, raw: o.nRaw, refRaw: r.nraw_pkg };
});
// Secondary: the exact root of the power equation (no search tolerance)
check('Kappa, exact non-centrality (uniroot in R)', kap, function (r) {
  var o = kres(r);
  return { n: o.nExact, refN: r.n_exact, raw: o.lambdaExact / o.sum, refRaw: r.nraw_exact };
});
var dif = kap.filter(function (r) { return r.n_pkg !== r.n_exact; }).length;
report.push({ test: 'Info: kappaSize printed n vs exact root', rows: kap.length, mismatches: 0, note: dif + ' rows differ by 1 subject (package search tolerance)' });
check('ICC test vs ICC.Sample.Size::calculateIccSampleSize', readCsv('ref_icc_test.csv'), function (r) {
  var o = SS.iccTest({ r1: r.p, r0: r.p0, k: r.k, alpha: r.alpha, tails: r.tails, power: r.power });
  return { n: o.n, refN: r.n, raw: o.nRaw, refRaw: r.nraw };
});
check('ICC precision vs presize::prec_icc (Bonett)', readCsv('ref_icc_ci.csv'), function (r) {
  var o = SS.iccPrecision({ rho: r.rho, k: r.k, width: r.w, conf: r.conf });
  return { n: o.n, refN: r.n, raw: o.nRaw + o.adj, refRaw: r.nraw };
});

// ---- Recruitment plan for a finite population (prevalence tab) ----
// You cannot invite more people than the population holds. Checks: (1) the plan is flagged when
// n / (1 - non-response) > N, (2) in that case the expected responses really are below n,
// (3) the "reachable margin" the page suggests gives a plan that fits when it is entered.
(function () {
  var bad = [], cases = 0, flagged = 0, suggested = 0;
  [0.02, 0.05, 0.1, 0.3, 0.5, 0.8, 0.95].forEach(function (p) {
    [0.01, 0.02, 0.03, 0.05, 0.1].forEach(function (d) {
      [0.9, 0.95, 0.99].forEach(function (conf) {
        [null, 2, 10, 50, 100, 250, 800, 5000].forEach(function (N) {
          [1, 1.5, 2].forEach(function (deff) {
            [0, 5, 10, 20, 30, 50, 75].forEach(function (nr) {
              cases++;
              var o = { p: p, d: d, conf: conf, N: N, deff: deff, nonresponsePct: nr };
              var q = SS.prevalencePlan(o), n = q.calc.n;
              var ok = q.invite === SS.inflate(n, nr);
              if (N === null) ok = ok && q.feasible;
              else ok = ok && (q.feasible === (q.invite <= N)) && n <= N;
              if (!q.feasible) {
                flagged++;
                ok = ok && q.expectedResponses < n && q.neededResponseRate > 1 - nr / 100 - 1e-12;
                if (q.reachableMargin !== null) {
                  var dSug = Math.ceil(q.reachableMargin * 1000 - 1e-9) / 1000;   // as shown on the page
                  if (dSug < 0.5) {
                    suggested++;
                    var q2 = SS.prevalencePlan({ p: p, d: dSug, conf: conf, N: N, deff: deff, nonresponsePct: nr });
                    ok = ok && q2.feasible && dSug >= d;
                  }
                }
              }
              if (!ok) bad.push(o);
            });
          });
        });
      });
    });
  });
  if (bad.length) { allOk = false; console.log('plan mismatches:', JSON.stringify(bad.slice(0, 5))); }
  report.push({ test: 'Prevalence recruitment plan: never more invitations than people', rows: cases, mismatches: bad.length,
    note: flagged + ' plans flagged as not feasible; ' + suggested + ' suggested margins re-checked' });

  // The three scenarios from the 18 Dec 2026 review (30% prevalence, +-5 points, 95%)
  function plan(N, nr) { return SS.prevalencePlan({ p: 0.3, d: 0.05, conf: 0.95, N: N, deff: 1, nonresponsePct: nr }); }
  var a = plan(100, 30), b = plan(100, 20), c = plan(null, 10);
  var okA = a.calc.n === 77 && !a.feasible && Math.abs(a.expectedResponses - 70) < 1e-9 && Math.abs(a.neededResponseRate - 0.77) < 1e-12;
  var okB = b.calc.n === 77 && b.feasible && b.invite === 97;
  var okC = c.calc.n === 323 && c.feasible && c.invite === 359;
  if (!(okA && okB && okC)) allOk = false;
  report.push({ test: 'Review scenarios: N=100 & 30% non-response flagged; 20% -> 77/97; no N, 10% -> 323/359', rows: 3,
    mismatches: [okA, okB, okC].filter(function (x) { return !x; }).length });
}());

console.table(report);
fs.writeFileSync(path.join(__dirname, 'compare-results.json'), JSON.stringify(report, null, 2));
console.log(allOk ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
process.exit(allOk ? 0 : 1);
