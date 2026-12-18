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

console.table(report);
fs.writeFileSync(path.join(__dirname, 'compare-results.json'), JSON.stringify(report, null, 2));
console.log(allOk ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
process.exit(allOk ? 0 : 1);
