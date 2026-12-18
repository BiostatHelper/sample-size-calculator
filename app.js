/* BiostatHelper Sample Size Calculator - page logic. MIT License. */
(function () {
  'use strict';

  var REF = {
    lwanga: 'Lwanga, S. K., & Lemeshow, S. (1991). Sample size determination in health studies: A practical manual. World Health Organization.',
    buderer: 'Buderer, N. M. (1996). Statistical methodology: I. Incorporating the prevalence of disease into the sample size calculation for sensitivity and specificity. Academic Emergency Medicine, 3(9), 895\u2013900. https://doi.org/10.1111/j.1553-2712.1996.tb03538.x',
    donner: 'Donner, A., & Eliasziw, M. (1992). A goodness-of-fit approach to inference procedures for the kappa statistic: Confidence interval construction, significance-testing and sample size estimation. Statistics in Medicine, 11(11), 1511\u20131519. https://doi.org/10.1002/sim.4780111109',
    kappasize: 'Rotondi, M. A. (2018). kappaSize: Sample size estimation functions for studies of interobserver agreement (Version 1.2) [R package]. https://doi.org/10.32614/CRAN.package.kappaSize',
    walter: 'Walter, S. D., Eliasziw, M., & Donner, A. (1998). Sample size and optimal designs for reliability studies. Statistics in Medicine, 17(1), 101\u2013110. https://doi.org/10.1002/(SICI)1097-0258(19980115)17:1<101::AID-SIM727>3.0.CO;2-E',
    bonett: 'Bonett, D. G. (2002). Sample size requirements for estimating intraclass correlations with desired precision. Statistics in Medicine, 21(9), 1331\u20131335. https://doi.org/10.1002/sim.1108'
  };

  var TABS = ['prevalence', 'diagnostic', 'kappa', 'icc'];
  var current = 'prevalence';

  // ---------- helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function panel(tab) { return $('[data-panel="' + tab + '"]'); }
  function n0(x) { return Number(x).toLocaleString('en-US'); }
  function d1(x) { return (Math.round(x * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function d2(x) { return Number(x).toFixed(2); }
  function trimNum(x) { return String(Number(Number(x).toFixed(4))); }
  function pct(x) { return trimNum(x) + '%'; }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function markPlaceholders(s) { return esc(s).replace(/\[([^\]]+)\]/g, '<span class="ph">[$1]</span>'); }

  function readPanel(tab) {
    var vals = {};
    $all('[data-key]', panel(tab)).forEach(function (el) {
      if (el.type === 'radio') { if (el.checked) vals[el.dataset.key] = el.value; return; }
      vals[el.dataset.key] = el.value;
    });
    return vals;
  }
  function num(v) { return v === '' || v === undefined || v === null ? NaN : Number(v); }
  function markBad(tab, key, bad) {
    var el = $('[data-key="' + key + '"]', panel(tab));
    if (el && el.type !== 'radio') el.classList.toggle('bad', !!bad);
  }


  function render(tab, out) {
    var box = document.getElementById('r-' + tab);
    if (out.error) { box.innerHTML = '<div class="error">' + esc(out.error) + '</div>'; return; }
    var html = '<div class="big">';
    out.big.forEach(function (b) { html += '<div class="num' + (b[2] ? ' ' + b[2] : '') + '"><b>' + n0(b[0]) + '</b><span>' + esc(b[1]) + '</span></div>'; });
    html += '</div>';
    (out.notes || []).forEach(function (t, i) { html += '<p class="' + (out.blocked && i === 0 ? 'error' : 'note') + '">' + t + '</p>'; });
    html += '<ul class="steps">' + out.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>';
    if (out.blocked) {
      // The plan cannot be carried out, so no paragraph is offered for pasting.
      html += '<div class="para-head"><h3>Paste into your ethics application or thesis</h3></div>';
      html += '<div class="error" id="para-' + tab + '-blocked">' + out.blocked + '</div>';
    } else {
      html += '<div class="para-head"><h3>Paste into your ethics application or thesis</h3>' +
        '<button type="button" class="copy" data-copy="para">Copy text</button></div>';
      html += '<div class="para" id="para-' + tab + '">' + markPlaceholders(out.para) + '\n\nReferences\n' +
        out.refs.map(function (r) { return esc(r); }).join('\n') + '</div>';
      html += '<p class="note">Replace the <span class="ph">[highlighted parts]</span> with your own details before you paste.</p>';
    }
    html += '<div class="para-head"><span></span><button type="button" class="copy ghost" data-copy="link">Copy link to this calculation</button></div>';
    html += '<details><summary>Method details</summary>' + out.method + '</details>';
    box.innerHTML = html;
    box._plain = out.blocked ? '' : out.para + '\n\nReferences\n' + out.refs.join('\n');
  }

  // ---------- 1. Prevalence ----------
  function calcPrevalence(v) {
    var p = num(v.p), d = num(v.d), conf = num(v.conf), nr = num(v.nr) || 0;
    var N = v.N === '' ? null : num(v.N), deff = v.deff === '' ? 1 : num(v.deff);
    var bad = { p: !(p > 0 && p < 100), d: !(d > 0 && d < 100), nr: !(nr >= 0 && nr < 90),
      N: N !== null && !(N >= 1 && Math.floor(N) === N), deff: !(deff >= 1) };
    Object.keys(bad).forEach(function (k) { markBad('prevalence', k, bad[k]); });
    if (Object.keys(bad).some(function (k) { return bad[k]; }))
      return { error: 'Please check the highlighted fields. Prevalence and precision must be between 0 and 100, population size a whole number, design effect 1 or more, non-response below 90%.' };
    var plan = SS.prevalencePlan({ p: p / 100, d: d / 100, conf: conf / 100, N: N, deff: deff, nonresponsePct: nr });
    var r = plan.calc, nFinal = plan.invite;
    var notes = [];
    var askQ = ' Check whether this is precise enough for your research question.';
    if (d >= p) notes.push('<strong>Check your margin of error:</strong> \u00b1' + trimNum(d) + ' points is ' + (d > p ? 'larger than' : 'as large as') +
      ' the expected prevalence itself (' + pct(p) + '), so the interval would reach down to 0%.' + askQ);
    else if (d >= 100 - p) notes.push('<strong>Check your margin of error:</strong> \u00b1' + trimNum(d) + ' points is ' + (d > 100 - p ? 'larger than' : 'as large as') +
      ' the distance from ' + pct(p) + ' to 100%, so the interval would reach 100%.' + askQ);
    else if (Math.min(p, 100 - p) < 10) notes.push('With an expected prevalence of ' + pct(p) + ', a margin of \u00b1' + trimNum(d) + ' points gives an interval from about ' +
      trimNum(p - d) + '% to ' + trimNum(p + d) + '%.' + askQ);
    if (plan.feasible && r.fpc && r.n === N) notes.push('The required sample is your whole population (a census).');
    var steps = ['n\u2080 = z\u00b2 \u00b7 p(1 \u2212 p) / d\u00b2 = ' + r.z.toFixed(3) + '\u00b2 \u00d7 ' + trimNum(p / 100) + ' \u00d7 ' + trimNum(1 - p / 100) +
      ' / ' + trimNum(d / 100) + '\u00b2 = ' + d1(r.n0raw) + ' \u2192 <b>' + n0(r.n0) + '</b>'];
    var para = 'The sample size was calculated with the formula for estimating a single proportion, n = z\u00b2p(1 \u2212 p)/d\u00b2 (Lwanga & Lemeshow, 1991). ' +
      'Based on [source, e.g. a previous study in a similar population], the expected prevalence of [outcome] was taken as ' + pct(p) + '. ' +
      'With an absolute precision of \u00b1' + trimNum(d) + ' percentage points and a ' + pct(conf) + ' confidence level (z = ' + r.z.toFixed(2) + '), the minimum sample size was ' + n0(r.n0) + '.';
    if (r.deff > 1) {
      steps.push('\u00d7 design effect ' + trimNum(r.deff) + ' = ' + d1(r.nDeffRaw) + ' \u2192 <b>' + n0(r.nDeff) + '</b>');
      para += ' Because [cluster / multistage] sampling will be used, a design effect of ' + trimNum(r.deff) + ' was applied (n = ' + n0(r.nDeff) + ').';
    }
    if (r.fpc) {
      steps.push('Finite population correction, N = ' + n0(N) + ': n = n\u2032 / (1 + (n\u2032 \u2212 1)/N) = ' + d1(r.nRaw) + ' \u2192 <b>' + n0(r.n) + '</b>');
      para += ' After the finite population correction for a population of ' + n0(N) + ' [population description], the required sample size was ' + n0(r.n) + '.';
    }
    var big = [[r.n, 'minimum sample size']];
    var blocked = null;
    if (!plan.feasible) {
      // More invitations would be needed than there are people. Do not offer a number to invite
      // or a paragraph: show what inviting everyone would give and what has to change.
      var exp = plan.expectedResponses;
      var rate = Math.ceil(plan.neededResponseRate * 1000 - 1e-9) / 10;
      var warn = '<strong>This plan does not fit your population.</strong> You need ' + n0(r.n) + ' completed responses. If you invite all ' + n0(N) +
        ' eligible people and ' + pct(100 - nr) + ' respond, you can expect about ' + d1(exp) + ' responses. Reaching the target requires a response rate of at least ' + trimNum(rate) + '%.';
      if (plan.reachableMargin !== null) {
        var reachPts = Math.ceil(plan.reachableMargin * 1000 - 1e-9) / 10;
        if (reachPts < 50) warn += ' With ' + n0(Math.floor(exp + 1e-9)) + ' responses, the margin of error would be about \u00b1' + trimNum(reachPts) + ' points instead of \u00b1' + trimNum(d) + '.';
      }
      warn += ' Review your recruitment plan or margin of error before using this calculation in your protocol.';
      notes.unshift(warn);
      steps.push('Non-response ' + pct(nr) + ': inviting all ' + n0(N) + ' people gives about ' + d1(exp) + ' responses, fewer than the <b>' + n0(r.n) + '</b> needed');
      big = [[r.n, 'completed responses needed'], [Math.round(exp * 10) / 10, 'responses expected if all ' + n0(N) + ' are invited', 'warn']];
      blocked = 'There is no paragraph to paste for this plan, because it cannot be carried out as written. Change the margin of error, the expected non-response or your recruitment plan until the number to invite fits your population.';
    } else if (nr > 0) {
      steps.push('Non-response ' + pct(nr) + ': ' + n0(r.n) + ' / (1 \u2212 ' + trimNum(nr / 100) + ') \u2192 <b>' + n0(nFinal) + '</b>');
      if (plan.census) {
        para += ' Allowing for an expected non-response rate of ' + pct(nr) + ', all ' + n0(N) + ' members of the population will be invited.';
        big.push([nFinal, 'to invite: your whole population']);
      } else {
        para += ' Allowing for an expected non-response rate of ' + pct(nr) + ', ' + n0(nFinal) + ' participants will be invited.';
        big.push([nFinal, 'to invite (with ' + pct(nr) + ' non-response)']);
      }
    }
    return {
      big: big, notes: notes, steps: steps, para: para, refs: [REF.lwanga], blocked: blocked,
      method: '<p>Normal-approximation (Wald) formula for one proportion: n = z\u00b2p(1\u2212p)/d\u00b2, where d is the half-width of the confidence interval. ' +
        'It gives the same n as <code>presize::prec_prop(p, conf.width = 2d, method = "wald")</code> in R. ' +
        'Design effect multiplies n. The finite population correction is n\u2032/(1 + (n\u2032\u22121)/N), which is the same as the common formula n = N z\u00b2pq / (d\u00b2(N\u22121) + z\u00b2pq). Results are rounded up.</p>'
    };
  }

  // ---------- 2. Diagnostic accuracy ----------
  function calcDiagnostic(v) {
    var se = num(v.se), sp = num(v.sp), prev = num(v.prev), dse = num(v.dse), dsp = num(v.dsp), conf = num(v.conf), nr = num(v.nr) || 0;
    var bad = { se: !(se > 0 && se < 100), sp: !(sp > 0 && sp < 100), prev: !(prev > 0 && prev < 100),
      dse: !(dse > 0 && dse < 100), dsp: !(dsp > 0 && dsp < 100), nr: !(nr >= 0 && nr < 90) };
    Object.keys(bad).forEach(function (k) { markBad('diagnostic', k, bad[k]); });
    if (Object.keys(bad).some(function (k) { return bad[k]; }))
      return { error: 'Please check the highlighted fields. All percentages must be between 0 and 100, dropout below 90%.' };
    var r = SS.diagnostic({ se: se / 100, sp: sp / 100, prev: prev / 100, dSe: dse / 100, dSp: dsp / 100, conf: conf / 100 });
    var nFinal = SS.inflate(r.n, nr);
    var notes = [];
    if (se + dse > 100 || sp + dsp > 100) notes.push('<strong>Check your precision:</strong> expected value + precision is above 100%. Use a smaller precision.');
    notes.push('Recruiting people with and without the condition separately (case\u2013control design)? Then you need at least <b>' + n0(r.cases) + '</b> with the condition and <b>' + n0(r.non) + '</b> without it (before dropout).');
    var steps = [
      'People with the condition needed (sensitivity): z\u00b2 \u00b7 Se(1 \u2212 Se) / d\u00b2 = ' + d1(r.casesRaw),
      'Total for sensitivity: ' + d1(r.casesRaw) + ' / prevalence ' + trimNum(prev / 100) + ' = ' + d1(r.nSeRaw) + ' \u2192 <b>' + n0(r.nSe) + '</b>',
      'People without the condition needed (specificity): z\u00b2 \u00b7 Sp(1 \u2212 Sp) / d\u00b2 = ' + d1(r.nonRaw),
      'Total for specificity: ' + d1(r.nonRaw) + ' / (1 \u2212 ' + trimNum(prev / 100) + ') = ' + d1(r.nSpRaw) + ' \u2192 <b>' + n0(r.nSp) + '</b>',
      'Minimum sample size = the larger one = <b>' + n0(r.n) + '</b> (driven by ' + r.driver + ')'
    ];
    var para = 'The sample size was calculated with the method of Buderer (1996), which takes the prevalence of the target condition into account. ' +
      'Based on [source, e.g. a previous study], the expected sensitivity and specificity of [index test] were ' + pct(se) + ' and ' + pct(sp) +
      ', and the prevalence of [target condition] in the study population was expected to be ' + pct(prev) + '. ' +
      'For a ' + pct(conf) + ' confidence level and a precision (half-width of the confidence interval) of \u00b1' + trimNum(dse) + ' percentage points for sensitivity and \u00b1' + trimNum(dsp) +
      ' for specificity, the required sample size was ' + n0(r.nSe) + ' for sensitivity and ' + n0(r.nSp) + ' for specificity. The larger number, ' + n0(r.n) +
      ', was taken as the minimum sample size; with the expected prevalence, this sample includes about ' + n0(Math.round(r.expCases)) + ' participants with and ' +
      n0(Math.round(r.expNon)) + ' without [target condition] according to [reference standard].';
    if (nr > 0) {
      steps.push('Dropout ' + pct(nr) + ': ' + n0(r.n) + ' / (1 \u2212 ' + trimNum(nr / 100) + ') \u2192 <b>' + n0(nFinal) + '</b>');
      para += ' Allowing for ' + pct(nr) + ' dropout or missing reference standard results, ' + n0(nFinal) + ' participants will be recruited.';
    }
    var big = [[r.n, 'minimum sample size']];
    if (nr > 0) big.push([nFinal, 'to recruit (with ' + pct(nr) + ' dropout)']);
    return {
      big: big, notes: notes, steps: steps, para: para, refs: [REF.buderer],
      method: '<p>Buderer (1996): the number of people with the condition is z\u00b2Se(1\u2212Se)/d\u00b2, divided by the prevalence to get the total sample; the same for specificity with (1 \u2212 prevalence). ' +
        'The larger total is used. Gives the same totals as <code>presize::prec_sens()</code> and <code>presize::prec_spec()</code> with <code>method = "wald"</code> in R. Results are rounded up.</p>' +
        '<p>Use the prevalence expected in <em>your</em> study sample (for example, in a referral clinic it is usually higher than in the general population).</p>'
    };
  }

  // ---------- 3. Kappa ----------
  function calcKappa(v) {
    var k1 = num(v.k1), k0 = num(v.k0), p = num(v.p), m = num(v.m), alpha = num(v.alpha), power = num(v.power), nr = num(v.nr) || 0;
    var bad = { k1: !(k1 > 0 && k1 < 1), k0: !(k0 >= 0 && k0 < 1 && k0 < k1), p: !(p > 0 && p < 100), nr: !(nr >= 0 && nr < 90) };
    Object.keys(bad).forEach(function (k) { markBad('kappa', k, bad[k]); });
    if (Object.keys(bad).some(function (k) { return bad[k]; }))
      return { error: 'Please check the highlighted fields. Kappa values must be between 0 and 1, and the minimum acceptable kappa must be lower than the expected kappa.' };
    var r = SS.kappa({ k0: k0, k1: k1, p: p / 100, raters: m, alpha: alpha, power: power / 100 });
    var nFinal = SS.inflate(r.n, nr);
    var notes = [];
    if (r.lowCount) notes.push('<strong>Warning:</strong> at least one expected cell count is below 5 (the rarer rating is too rare for this n). The approximation may be poor; consider a larger sample.');
    var steps = [
      'Chance of each pattern of "yes" ratings under the null (\u03ba = ' + trimNum(k0) + ') and expected (\u03ba = ' + trimNum(k1) + ') agreement, with ' + m + ' raters',
      'Effect: \u03a3 (P\u2081 \u2212 P\u2080)\u00b2 / P\u2080 = ' + r.sum.toFixed(5),
      'Chi-square (1 df) non-centrality for \u03b1 = ' + trimNum(alpha) + ', power ' + pct(power) + ': \u03bb = ' + r.lambda.toFixed(4),
      'n = \u03bb / effect = ' + d1(r.nRaw) + ' \u2192 <b>' + n0(r.n) + '</b> subjects'
    ];
    var para = 'The sample size was calculated with the goodness-of-fit approach of Donner and Eliasziw (1992) for the kappa statistic with a binary outcome' +
      (m > 2 ? ', extended to ' + m + ' raters' : '') + ', using the same method as the kappaSize R package (Rotondi, 2018). ' +
      'Based on [source, e.g. a pilot study], the expected kappa was ' + d2(k1) + ' and the expected proportion of positive ratings was ' + pct(p) + '. ' +
      'To show that agreement between the ' + m + ' raters is higher than a minimum acceptable kappa of ' + d2(k0) + ' (null hypothesis), with a two-sided significance level of ' +
      trimNum(alpha) + ' and ' + pct(power) + ' power, ' + n0(r.n) + ' subjects are required.';
    if (nr > 0) {
      steps.push('Dropout ' + pct(nr) + ': ' + n0(r.n) + ' / (1 \u2212 ' + trimNum(nr / 100) + ') \u2192 <b>' + n0(nFinal) + '</b>');
      para += ' Allowing for ' + pct(nr) + ' dropout or unusable ratings, ' + n0(nFinal) + ' subjects will be included.';
    }
    var big = [[r.n, 'subjects, each rated by ' + m + ' raters']];
    if (nr > 0) big.push([nFinal, 'to include (with ' + pct(nr) + ' dropout)']);
    return {
      big: big, notes: notes, steps: steps, para: para, refs: [REF.donner, REF.kappasize],
      method: '<p>Hypothesis test H\u2080: \u03ba = \u03ba\u2080 against H\u2081: \u03ba = \u03ba\u2081 for a yes/no rating, using the common-correlation model and a chi-square goodness-of-fit test (Donner & Eliasziw, 1992). ' +
        'Gives the same n as <code>kappaSize::PowerBinary(kappa0, kappa1, props, raters, alpha, power)</code> in R. Results are rounded up.</p>' +
        '<p>With two raters this is the usual way to plan a study that will report Cohen\u2019s kappa; it assumes that both raters say \u201cyes\u201d about equally often. ' +
        'With 3 to 6 raters the statistic is a multi-rater kappa, not Cohen\u2019s kappa, so analyse the data with a multi-rater method (for example Fleiss\u2019 kappa).</p>' +
        '<p>For ratings with 3 or more categories, use <code>kappaSize::Power3Cats()</code> (and similar) in R; this page covers yes/no ratings only.</p>'
    };
  }

  // ---------- 4. ICC ----------
  function calcIcc(v) {
    var mode = v.mode || 'test';
    var r1 = num(v.r1), r0 = num(v.r0), w = num(v.w), k = num(v.k), alpha = num(v.alpha), tails = num(v.tails), power = num(v.power), conf = num(v.conf), nr = num(v.nr) || 0;
    var bad = { r1: !(r1 > 0 && r1 < 1), k: !(k >= 2 && Math.floor(k) === k && k <= 100), nr: !(nr >= 0 && nr < 90),
      r0: mode === 'test' && !(r0 >= 0 && r0 < 1 && r0 < r1), w: mode === 'ci' && !(w > 0 && w < 2) };
    Object.keys(bad).forEach(function (key) { markBad('icc', key, bad[key]); });
    if (Object.keys(bad).some(function (key) { return bad[key]; }))
      return { error: 'Please check the highlighted fields. ICC values must be between 0 and 1, the minimum acceptable ICC lower than the expected ICC, and k a whole number of 2 or more.' };
    var r, steps, para, refs, method, big, nFinal;
    if (mode === 'test') {
      r = SS.iccTest({ r1: r1, r0: r0, k: k, alpha: alpha, tails: tails, power: power / 100 });
      nFinal = SS.inflate(r.n, nr);
      steps = [
        'F(\u03c1) = (1 + (k\u22121)\u03c1) / (1 \u2212 \u03c1): F(' + trimNum(r1) + ') = ' + r.F1.toFixed(3) + ', F(' + trimNum(r0) + ') = ' + r.F0.toFixed(3),
        'z\u03b1 = ' + r.zA.toFixed(3) + ' (' + (tails === 1 ? 'one' : 'two') + '-sided), z\u03b2 = ' + r.zB.toFixed(3),
        'n = 1 + 2(z\u03b1 + z\u03b2)\u00b2k / [ln(F\u2081/F\u2080)\u00b2(k \u2212 1)] = ' + d1(r.nRaw) + ' \u2192 <b>' + n0(r.n) + '</b> subjects (' + n0(r.ratings) + ' measurements)'
      ];
      para = 'The sample size was calculated with the method of Walter, Eliasziw and Donner (1998) for reliability studies. ' +
        'Based on [source, e.g. a pilot study], the expected intraclass correlation coefficient (ICC) was ' + d2(r1) + '. ' +
        'To show that the ICC is higher than a minimum acceptable value of ' + d2(r0) + ' (null hypothesis), with ' + k + ' ratings per subject, a ' +
        (tails === 1 ? 'one' : 'two') + '-sided significance level of ' + trimNum(alpha) + ' and ' + pct(power) + ' power, ' + n0(r.n) +
        ' subjects are required (' + n0(r.ratings) + ' measurements in total).';
      refs = [REF.walter];
      method = '<p>Hypothesis test H\u2080: \u03c1 = \u03c1\u2080 against H\u2081: \u03c1 = \u03c1\u2081 (Walter, Eliasziw & Donner, 1998). Gives the same n as ' +
        '<code>ICC.Sample.Size::calculateIccSampleSize(p, p0, k, alpha, tails, power)</code> in R. Results are rounded up.</p>';
    } else {
      r = SS.iccPrecision({ rho: r1, k: k, width: w, conf: conf / 100 });
      nFinal = SS.inflate(r.n, nr);
      steps = [
        'n = 8z\u00b2(1 \u2212 \u03c1)\u00b2(1 + (k\u22121)\u03c1)\u00b2 / [k(k \u2212 1)w\u00b2] + 1 = ' + d1(r.nRaw),
      ];
      if (r.adj > 0) steps.push('k = 2 and ICC \u2265 0.70: add 5\u03c1 = ' + d2(r.adj) + ' (Bonett\u2019s adjustment) = ' + d1(r.nRaw + r.adj));
      steps.push('Rounded up: <b>' + n0(r.n) + '</b> subjects (' + n0(r.ratings) + ' measurements)');
      para = 'The sample size was calculated with the method of Bonett (2002) for estimating an intraclass correlation coefficient (ICC) with a desired precision. ' +
        'Based on [source, e.g. a pilot study], the expected ICC was ' + d2(r1) + '. With ' + k + ' ratings per subject, ' + n0(r.n) +
        ' subjects (' + n0(r.ratings) + ' measurements) are required for the ' + pct(conf) + ' confidence interval of the ICC to have a total width of ' + trimNum(w) +
        ' (about \u00b1' + trimNum(w / 2) + ')' + (r.adj > 0 ? ', including Bonett\u2019s adjustment for two ratings and an ICC of 0.70 or higher' : '') + '.';
      refs = [REF.bonett];
      method = '<p>Precision approach (Bonett, 2002): n = 8z\u00b2(1\u2212\u03c1)\u00b2(1+(k\u22121)\u03c1)\u00b2 / (k(k\u22121)w\u00b2) + 1, where w is the full width of the confidence interval; ' +
        'for k = 2 and \u03c1 \u2265 0.7, 5\u03c1 is added. Gives the same n as <code>presize::prec_icc(rho, k, conf.width)</code> in R. Results are rounded up.</p>';
    }
    method += '<p>Both formulas are based on the one-way random-effects model; they are also widely used to plan studies analysed with two-way ICC models.</p>';
    if (nr > 0) {
      steps.push('Dropout ' + pct(nr) + ': ' + n0(r.n) + ' / (1 \u2212 ' + trimNum(nr / 100) + ') \u2192 <b>' + n0(nFinal) + '</b>');
      para += ' Allowing for ' + pct(nr) + ' dropout, ' + n0(nFinal) + ' subjects will be included.';
    }
    var notes = [];
    if (mode === 'test' && r.n < 20) notes.push('With fewer than 20 subjects this approximation is less accurate (the real power can be a few points lower). Consider adding a few subjects.');
    big = [[r.n, 'subjects, ' + k + ' ratings each']];
    if (nr > 0) big.push([nFinal, 'to include (with ' + pct(nr) + ' dropout)']);
    return { big: big, notes: notes, steps: steps, para: para, refs: refs, method: method };
  }

  var CALC = { prevalence: calcPrevalence, diagnostic: calcDiagnostic, kappa: calcKappa, icc: calcIcc };

  function iccModeVisibility() {
    var mode = readPanel('icc').mode || 'test';
    $all('[data-mode]', panel('icc')).forEach(function (el) { el.style.display = el.dataset.mode === mode ? '' : 'none'; });
  }

  function stateString(tab) {
    var v = readPanel(tab), parts = [];
    Object.keys(v).forEach(function (k) { if (v[k] !== '') parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v[k])); });
    return tab + '?' + parts.join('&');
  }

  function update(tab, keepHash) {
    if (tab === 'icc') iccModeVisibility();
    var out;
    try { out = CALC[tab](readPanel(tab)); } catch (e) { out = { error: 'Something went wrong: ' + e.message }; }
    render(tab, out);
    if (!keepHash && window.history && history.replaceState) history.replaceState(null, '', '#' + stateString(tab));
  }

  function showTab(tab, keepHash) {
    current = tab;
    $all('nav.tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'); });
    $all('.panel').forEach(function (p) { p.classList.toggle('active', p.dataset.panel === tab); });
    update(tab, keepHash);
  }

  function loadHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!h) return 'prevalence';
    var q = h.split('?'), tab = q[0];
    if (TABS.indexOf(tab) < 0) return 'prevalence';
    if (q[1]) {
      q[1].split('&').forEach(function (pair) {
        var kv = pair.split('='), key = kv[0], val = kv[1] === undefined ? '' : kv[1];
        $all('[data-key="' + key + '"]', panel(tab)).forEach(function (el) {
          if (el.type === 'radio') el.checked = el.value === val; else el.value = val;
        });
      });
    }
    return tab;
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    $all('nav.tabs button').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.tab); }); });
    TABS.forEach(function (tab) {
      $all('[data-key]', panel(tab)).forEach(function (el) {
        el.addEventListener('input', function () { update(tab); });
        el.addEventListener('change', function () { update(tab); });
      });
    });
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-copy]');
      if (!btn) return;
      var box = btn.closest('.result');
      var text = btn.dataset.copy === 'link' ? location.href.split('#')[0] + '#' + stateString(current) : box._plain;
      if (!text) return;
      copyText(text).then(function () { toast(btn.dataset.copy === 'link' ? 'Link copied' : 'Text copied'); },
        function () { toast('Could not copy. Please select the text and copy it.'); });
    });
    var start = loadHash();
    TABS.forEach(function (t) { if (t !== start) update(t, true); });
    showTab(start, !location.hash);
  });
})();
