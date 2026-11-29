/*
 * decide.js - the registered decision rules the site evaluates.
 *
 * Failure this prevents: a verdict chosen after seeing the data, or a small,
 * unfinished run reported as if it were the planned one. Each rule returns
 * the registered refuted_if sentence, the numbers it used, and one outcome:
 *
 *   supported | refuted | not-refuted | undecided | extend | partial
 *
 * A run with fewer than the planned units is always "partial", reported as
 * "for information only: partial data", whatever its numbers look like.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./stats.js'));
  } else {
    root.Lab = root.Lab || {};
    root.Lab.decide = factory(root.Lab.stats);
  }
}(typeof self !== 'undefined' ? self : this, function (stats) {
  'use strict';

  var PARTIAL = 'for information only: partial data';
  var WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  var TEXT = {
    supported: 'supported',
    refuted: 'refuted',
    'not-refuted': 'not refuted',
    undecided: 'undecided',
    partial: PARTIAL
  };

  function numberWord(n) { return WORDS[n] || String(n); }

  function result(rule, outcome, numbers, refutedIf, extra) {
    var r = {
      rule: rule,
      outcome: outcome,
      text: TEXT[outcome] || outcome,
      refuted_if: refutedIf || null,
      numbers: numbers,
      notes: []
    };
    if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
    return r;
  }

  /**
   * H-08, H-10: paired days. input.diffs are the complete pair differences
   * (first condition minus second); input.planned is the number of pairs registered.
   */
  function pairedSignflip(spec, input, refutedIf) {
    spec = spec || {};
    input = input || {};
    var diffs = input.diffs || [], planned = input.planned || 0;
    var alpha = typeof spec.alpha === 'number' ? spec.alpha : 0.05;
    var t = stats.signFlip(diffs, spec.direction);
    var numbers = {
      pairs: t.n, planned: planned, mean_difference: t.mean, positive: t.positive, negative: t.negative,
      zero: t.zero, p_two_sided: t.p_two, p_one_sided: t.p_one, direction: t.direction, alpha: alpha,
      patterns: t.patterns, exact: t.exact
    };
    if (t.n === 0 || t.n < planned || input.partial) {
      return result('paired_signflip', 'partial', numbers, refutedIf, { reason: input.partial || (t.n + ' of ' + planned + ' pairs complete') });
    }
    var m = t.direction === 'lower' ? -t.mean : t.mean;
    var outcome = m <= 1e-12 ? 'refuted' : (t.p_two < alpha ? 'supported' : 'undecided');
    return result('paired_signflip', outcome, numbers, refutedIf);
  }

  /**
   * H-09: per-unit gaps with three zones. Refuted when the mean gap in the
   * stated direction is under refute_below; supported when it is at least
   * support_at and the two-sided p is below alpha; otherwise undecided.
   */
  function pairedSignflipZones(spec, input, refutedIf) {
    spec = spec || {};
    input = input || {};
    var diffs = input.diffs || [], planned = input.planned || 0;
    var alpha = typeof spec.alpha === 'number' ? spec.alpha : 0.05;
    var t = stats.signFlip(diffs, spec.direction);
    var numbers = {
      units: t.n, planned: planned, mean_gap: t.mean, p_two_sided: t.p_two, p_one_sided: t.p_one,
      direction: t.direction, support_at: spec.support_at, refute_below: spec.refute_below, alpha: alpha,
      patterns: t.patterns, exact: t.exact
    };
    if (t.n === 0 || t.n < planned || input.partial) {
      return result('paired_signflip_zones', 'partial', numbers, refutedIf, { reason: input.partial || (t.n + ' of ' + planned + ' complete') });
    }
    // A gap computed as 0.24999999999999994 is exactly a quarter in the ratings: compare with a tolerance.
    var m = t.direction === 'lower' ? -t.mean : t.mean, tol = 1e-9;
    var outcome;
    if (m < spec.refute_below - tol) outcome = 'refuted';
    else if (m >= spec.support_at - tol && t.p_two < alpha) outcome = 'supported';
    else outcome = 'undecided';
    return result('paired_signflip_zones', outcome, numbers, refutedIf);
  }

  /**
   * H-06: correct picks out of trials with three zones, and a second block
   * when the first lands in the middle.
   */
  function binomialZones(spec, input, refutedIf) {
    spec = spec || {};
    input = input || {};
    var k = input.correct || 0, n = input.trials || 0;
    var first = spec.trials || 10, extendTo = spec.extend_to || null;
    var numbers = {
      correct: k, trials: n, planned: first, extend_to: extendTo,
      p_at_least: n ? stats.binomTail(k, n, 0.5) : null,
      refuted_at_least: spec.refuted_at_least, not_refuted_at_most: spec.not_refuted_at_most,
      extended_refuted_at_least: spec.extended_refuted_at_least
    };
    if (n < first) {
      return result('binomial_zones', 'partial', numbers, refutedIf, { reason: n + ' of ' + first + ' pairs judged' });
    }
    if (n === first) {
      if (k >= spec.refuted_at_least) return result('binomial_zones', 'refuted', numbers, refutedIf);
      if (k <= spec.not_refuted_at_most) return result('binomial_zones', 'not-refuted', numbers, refutedIf);
      if (extendTo) {
        var more = extendTo - first;
        return result('binomial_zones', 'extend', numbers, refutedIf, {
          text: 'undecided: run ' + numberWord(more) + ' more',
          extend_by: more
        });
      }
      return result('binomial_zones', 'undecided', numbers, refutedIf);
    }
    if (!extendTo || n < extendTo) {
      numbers.planned = extendTo || first;
      return result('binomial_zones', 'partial', numbers, refutedIf, { reason: n + ' of ' + (extendTo || first) + ' pairs judged' });
    }
    numbers.planned = extendTo;
    var r = result('binomial_zones', k >= spec.extended_refuted_at_least ? 'refuted' : 'not-refuted', numbers, refutedIf);
    if (n > extendTo) r.notes.push('More trials than planned (' + n + ' of ' + extendTo + '). The rule was applied to all of them.');
    return r;
  }

  /**
   * H-04: pooled accuracy above a bar, across enough judgements, with enough
   * raters each above their own bar. input.raters: [{id, correct, total}].
   */
  function accuracyThreshold(spec, input, refutedIf) {
    spec = spec || {};
    input = input || {};
    var raters = input.raters || [];
    var minRaters = input.min_raters || 0;
    var correct = 0, total = 0;
    raters.forEach(function (r) { correct += r.correct || 0; total += r.total || 0; });
    var bar = (spec.raters_above || {}).accuracy, need = (spec.raters_above || {}).count || 0;
    var per = raters.map(function (r) {
      var w = stats.wilson(r.correct, r.total), b = stats.binomTest(r.correct, r.total, 0.5);
      return {
        id: r.id, correct: r.correct, total: r.total, accuracy: r.total ? r.correct / r.total : null,
        lo: w.lo, hi: w.hi, p_two_sided: b.p_two, above: r.total ? r.correct / r.total > bar : false
      };
    });
    var above = per.filter(function (r) { return r.above; }).length;
    var pooled = stats.wilson(correct, total), test = stats.binomTest(correct, total, 0.5);
    var numbers = {
      judgements: total, correct: correct, pooled_accuracy: total ? correct / total : null,
      lo: pooled.lo, hi: pooled.hi, p_two_sided: test.p_two, pooled_above: spec.pooled_above,
      min_judgements: spec.min_judgements, raters: per, raters_above: above, raters_needed: need,
      rater_bar: bar, min_raters: minRaters
    };
    if (total < (spec.min_judgements || 0) || raters.length < minRaters) {
      return result('accuracy_threshold', 'partial', numbers, refutedIf, {
        reason: total + ' of ' + (spec.min_judgements || 0) + ' judgements, ' + raters.length + ' of ' + minRaters + ' raters'
      });
    }
    var refuted = total > 0 && correct / total > spec.pooled_above && above >= need;
    return result('accuracy_threshold', refuted ? 'refuted' : 'not-refuted', numbers, refutedIf);
  }

  var RULES = {
    paired_signflip: pairedSignflip,
    paired_signflip_zones: pairedSignflipZones,
    binomial_zones: binomialZones,
    accuracy_threshold: accuracyThreshold
  };

  /** Evaluate an experiment's registered decision on prepared input. */
  function evaluate(experiment, input) {
    var protocol = (experiment && experiment.protocol) || {};
    var spec = protocol.decision || {};
    var fn = RULES[spec.rule];
    if (!fn) throw new Error('The site cannot evaluate the rule ' + spec.rule + '. Model experiments are scored by tools/ai_probe.py.');
    return fn(spec, input, protocol.refuted_if);
  }

  return {
    PARTIAL: PARTIAL,
    RULES: RULES,
    paired_signflip: pairedSignflip,
    paired_signflip_zones: pairedSignflipZones,
    binomial_zones: binomialZones,
    accuracy_threshold: accuracyThreshold,
    evaluate: evaluate,
    numberWord: numberWord
  };
}));
