'use strict';

const assert = require('assert');
const fs = require('fs');
const M = require('./model.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}
function near(a, b, eps, msg) {
  const tolerance = eps === undefined ? 1e-12 : eps;
  assert.ok(Math.abs(a - b) <= tolerance,
    (msg || 'expected near') + ': ' + a + ' vs ' + b);
}
function sum(a) {
  return a.reduce((acc, x) => acc + x, 0);
}
function stripMode(world) {
  const copy = Object.assign({}, world);
  delete copy.mode;
  return copy;
}
function pick(obj, keys) {
  const out = {};
  keys.forEach(function (k) { out[k] = obj[k]; });
  return out;
}
function getPath(obj, path) {
  return path.split('.').reduce((value, key) => value[key], obj);
}
function eventAt(world, kind, tick) {
  return world.events.find(function (e) { return e.kind === kind && e.tick === tick; });
}

const SUMMARY_FIELDS = [
  'allReady50', 'drained50', 'nearFinal', 'near50', 'maxUnownedGap',
  'avgMinTail', 'avgHostTail', 'avgHandoffs', 'avgStaleHandoffs',
  'avgNotices', 'avgUnfundedNotice', 'avgAcceptances',
  'avgUnfundedAcceptance', 'avgReturned', 'avgRefusals', 'avgStaleReturns',
  'avgOrphanReturns', 'avgLateAfterReclaim', 'avgReclaims',
  'avgUnownedEpisodes', 'avgUnowned', 'avgMaxUnownedGap', 'avgOverstay',
  'avgCrossingTicks', 'avgCrossingEvents', 'avgCareMissed', 'avgBerthMissed'
];
const INTEGER_SUMMARY_FIELDS = new Set([
  'allReady50', 'drained50', 'nearFinal', 'near50', 'maxUnownedGap'
]);

const DEFAULT_24 = {
  "bound": {
    "allReady50": 0,
    "drained50": 24,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.29086383350443284,
    "avgHostTail": 0.29086383350443284,
    "avgHandoffs": 0,
    "avgStaleHandoffs": 0,
    "avgNotices": 0,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 0,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 0,
    "avgRefusals": 0,
    "avgStaleReturns": 0,
    "avgOrphanReturns": 0,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 0,
    "avgCrossingTicks": 0,
    "avgCrossingEvents": 0,
    "avgCareMissed": 116.45833333333333,
    "avgBerthMissed": 0
  },
  "dated": {
    "allReady50": 0,
    "drained50": 23,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 541,
    "avgMinTail": 0.29676603796963713,
    "avgHostTail": 0.297397671580473,
    "avgHandoffs": 2.2083333333333335,
    "avgStaleHandoffs": 1.375,
    "avgNotices": 6.416666666666667,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 3.25,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 3.25,
    "avgRefusals": 2.6666666666666665,
    "avgStaleReturns": 1.375,
    "avgOrphanReturns": 1.0416666666666667,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 2.4583333333333335,
    "avgUnowned": 411,
    "avgMaxUnownedGap": 406.0416666666667,
    "avgOverstay": 0,
    "avgCrossingTicks": 4.916666666666667,
    "avgCrossingEvents": 1.5833333333333333,
    "avgCareMissed": 136.70833333333334,
    "avgBerthMissed": 0
  },
  "any": {
    "allReady50": 0,
    "drained50": 6,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.35692181771645676,
    "avgHostTail": 0.41712783204323295,
    "avgHandoffs": 7.708333333333333,
    "avgStaleHandoffs": 4.375,
    "avgNotices": 24.75,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 9.75,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 9.708333333333334,
    "avgRefusals": 12.791666666666666,
    "avgStaleReturns": 4.375,
    "avgOrphanReturns": 2,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 119.04166666666667,
    "avgCrossingTicks": 16.125,
    "avgCrossingEvents": 5,
    "avgCareMissed": 173.08333333333334,
    "avgBerthMissed": 0
  },
  "current": {
    "allReady50": 0,
    "drained50": 12,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.34563093058494493,
    "avgHostTail": 0.4044197436865824,
    "avgHandoffs": 6,
    "avgStaleHandoffs": 0,
    "avgNotices": 28.291666666666668,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 11.583333333333334,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 11.458333333333334,
    "avgRefusals": 14.416666666666666,
    "avgStaleReturns": 5.208333333333333,
    "avgOrphanReturns": 0.25,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 201.16666666666666,
    "avgCrossingTicks": 19.208333333333332,
    "avgCrossingEvents": 5.916666666666667,
    "avgCareMissed": 165.5,
    "avgBerthMissed": 0
  },
  "reclaim": {
    "allReady50": 0,
    "drained50": 11,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 6,
    "avgMinTail": 0.34760717729356494,
    "avgHostTail": 0.3855776618301558,
    "avgHandoffs": 4.5,
    "avgStaleHandoffs": 0,
    "avgNotices": 28.958333333333332,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 11.25,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 11.125,
    "avgRefusals": 15.041666666666666,
    "avgStaleReturns": 5.208333333333333,
    "avgOrphanReturns": 1.4166666666666667,
    "avgLateAfterReclaim": 1.25,
    "avgReclaims": 9.375,
    "avgUnownedEpisodes": 13.416666666666666,
    "avgUnowned": 71.41666666666667,
    "avgMaxUnownedGap": 6,
    "avgOverstay": 0,
    "avgCrossingTicks": 19.833333333333332,
    "avgCrossingEvents": 6.166666666666667,
    "avgCareMissed": 170.625,
    "avgBerthMissed": 0
  }
};
const DEFAULT_1000 = {
  "bound": {
    "allReady50": 0,
    "drained50": 1000,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.29085483900796905,
    "avgHostTail": 0.29085483900796905,
    "avgHandoffs": 0,
    "avgStaleHandoffs": 0,
    "avgNotices": 0,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 0,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 0,
    "avgRefusals": 0,
    "avgStaleReturns": 0,
    "avgOrphanReturns": 0,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 0,
    "avgCrossingTicks": 0,
    "avgCrossingEvents": 0,
    "avgCareMissed": 115.934,
    "avgBerthMissed": 0
  },
  "dated": {
    "allReady50": 0,
    "drained50": 982,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 541,
    "avgMinTail": 0.2962266642830008,
    "avgHostTail": 0.2964209857794982,
    "avgHandoffs": 2.346,
    "avgStaleHandoffs": 1.534,
    "avgNotices": 6.674,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 3.256,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 3.255,
    "avgRefusals": 3.033,
    "avgStaleReturns": 1.54,
    "avgOrphanReturns": 0.868,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 2.376,
    "avgUnowned": 402.754,
    "avgMaxUnownedGap": 398.198,
    "avgOverstay": 0,
    "avgCrossingTicks": 5.688,
    "avgCrossingEvents": 1.695,
    "avgCareMissed": 136.977,
    "avgBerthMissed": 0
  },
  "any": {
    "allReady50": 0,
    "drained50": 288,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.35986387805139275,
    "avgHostTail": 0.4086662280604906,
    "avgHandoffs": 7.654,
    "avgStaleHandoffs": 4.538,
    "avgNotices": 24.585,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 9.606,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 9.524,
    "avgRefusals": 13.21,
    "avgStaleReturns": 4.538,
    "avgOrphanReturns": 1.87,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 114.387,
    "avgCrossingTicks": 16.726,
    "avgCrossingEvents": 5.075,
    "avgCareMissed": 172.225,
    "avgBerthMissed": 0
  },
  "current": {
    "allReady50": 0,
    "drained50": 505,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.34079914446276466,
    "avgHostTail": 0.409370258135795,
    "avgHandoffs": 5.895,
    "avgStaleHandoffs": 0,
    "avgNotices": 28.944,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 11.711,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 11.568,
    "avgRefusals": 15.178,
    "avgStaleReturns": 5.358,
    "avgOrphanReturns": 0.315,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 210.346,
    "avgCrossingTicks": 19.614,
    "avgCrossingEvents": 5.967,
    "avgCareMissed": 163.727,
    "avgBerthMissed": 0
  },
  "reclaim": {
    "allReady50": 0,
    "drained50": 570,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 6,
    "avgMinTail": 0.3404370542504945,
    "avgHostTail": 0.3944859336460894,
    "avgHandoffs": 4.539,
    "avgStaleHandoffs": 0,
    "avgNotices": 28.991,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 11.671,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 11.471,
    "avgRefusals": 15.295,
    "avgStaleReturns": 5.461,
    "avgOrphanReturns": 1.47,
    "avgLateAfterReclaim": 1.184,
    "avgReclaims": 9.448,
    "avgUnownedEpisodes": 13.55,
    "avgUnowned": 71.25,
    "avgMaxUnownedGap": 6,
    "avgOverstay": 0,
    "avgCrossingTicks": 20.44,
    "avgCrossingEvents": 6.129,
    "avgCareMissed": 171.668,
    "avgBerthMissed": 0
  }
};
const FREEBERTH_1000 = {
  "bound": {
    "allReady50": 1000,
    "drained50": 0,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.43476737478188177,
    "avgHostTail": 0.45550182528777544,
    "avgHandoffs": 0,
    "avgStaleHandoffs": 0,
    "avgNotices": 0,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 0,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 0,
    "avgRefusals": 0,
    "avgStaleReturns": 0,
    "avgOrphanReturns": 0,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 0,
    "avgCrossingTicks": 0,
    "avgCrossingEvents": 0,
    "avgCareMissed": 0,
    "avgBerthMissed": 0
  },
  "dated": {
    "allReady50": 1000,
    "drained50": 0,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 423,
    "avgMinTail": 0.43122836832198713,
    "avgHostTail": 0.4332574629838616,
    "avgHandoffs": 9.07,
    "avgStaleHandoffs": 6.981,
    "avgNotices": 19.497,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 16.63,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 16.068,
    "avgRefusals": 1.107,
    "avgStaleReturns": 7.085,
    "avgOrphanReturns": 6.548,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 4.752,
    "avgUnowned": 21.644,
    "avgMaxUnownedGap": 13.591,
    "avgOverstay": 0,
    "avgCrossingTicks": 28.248,
    "avgCrossingEvents": 8.579,
    "avgCareMissed": 2.366,
    "avgBerthMissed": 0
  },
  "any": {
    "allReady50": 1000,
    "drained50": 0,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.4310043768826407,
    "avgHostTail": 0.4323981284206538,
    "avgHandoffs": 9.612,
    "avgStaleHandoffs": 7.412,
    "avgNotices": 19.974,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 17.344,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 16.949,
    "avgRefusals": 1.184,
    "avgStaleReturns": 7.412,
    "avgOrphanReturns": 7.337,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 14.712,
    "avgCrossingTicks": 29.302,
    "avgCrossingEvents": 8.872,
    "avgCareMissed": 2.78,
    "avgBerthMissed": 0
  },
  "current": {
    "allReady50": 1000,
    "drained50": 0,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 0,
    "avgMinTail": 0.43086849338982003,
    "avgHostTail": 0.431334613854666,
    "avgHandoffs": 8.68,
    "avgStaleHandoffs": 0,
    "avgNotices": 19.656,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 17.04,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 16.934,
    "avgRefusals": 1.287,
    "avgStaleReturns": 7.31,
    "avgOrphanReturns": 0.944,
    "avgLateAfterReclaim": 0,
    "avgReclaims": 0,
    "avgUnownedEpisodes": 0,
    "avgUnowned": 0,
    "avgMaxUnownedGap": 0,
    "avgOverstay": 57.418,
    "avgCrossingTicks": 28.647,
    "avgCrossingEvents": 8.668,
    "avgCareMissed": 3.43,
    "avgBerthMissed": 0
  },
  "reclaim": {
    "allReady50": 1000,
    "drained50": 0,
    "nearFinal": 0,
    "near50": 0,
    "maxUnownedGap": 6,
    "avgMinTail": 0.43102375212495647,
    "avgHostTail": 0.43226531952305475,
    "avgHandoffs": 7.655,
    "avgStaleHandoffs": 0,
    "avgNotices": 21.964,
    "avgUnfundedNotice": 0,
    "avgAcceptances": 18.781,
    "avgUnfundedAcceptance": 0,
    "avgReturned": 18.69,
    "avgRefusals": 1.575,
    "avgStaleReturns": 8.053,
    "avgOrphanReturns": 2.982,
    "avgLateAfterReclaim": 1.997,
    "avgReclaims": 3.108,
    "avgUnownedEpisodes": 9.633,
    "avgUnowned": 42.207,
    "avgMaxUnownedGap": 5.988,
    "avgOverstay": 0,
    "avgCrossingTicks": 31.401,
    "avgCrossingEvents": 9.508,
    "avgCareMissed": 5.028,
    "avgBerthMissed": 0
  }
};
const SUSTAINABLE_1000 = {
  "bound": { "allReady50": 0, "drained50": 1000, "avgMinTail": 0.29086786869139275, "avgCareMissed": 0 },
  "dated": { "allReady50": 0, "drained50": 469, "avgMinTail": 0.3559080609252929, "avgCareMissed": 0 },
  "any": { "allReady50": 0, "drained50": 80, "avgMinTail": 0.3761770882594326, "avgCareMissed": 0 },
  "current": { "allReady50": 0, "drained50": 256, "avgMinTail": 0.36429508141446454, "avgCareMissed": 0 },
  "reclaim": { "allReady50": 0, "drained50": 184, "avgMinTail": 0.36688507879976173, "avgCareMissed": 0 }
};
const CONSTANT_BILL_1000 = {
  "bound": { "allReady50": 1000, "drained50": 0, "avgMinTail": 0.4318946738124257, "avgCareMissed": 148.478 },
  "dated": { "allReady50": 1000, "drained50": 0, "avgMinTail": 0.43177155056463, "avgCareMissed": 166.172 },
  "any": { "allReady50": 1000, "drained50": 0, "avgMinTail": 0.431580188906053, "avgCareMissed": 168.761 },
  "current": { "allReady50": 1000, "drained50": 0, "avgMinTail": 0.43133600854978643, "avgCareMissed": 168.653 },
  "reclaim": { "allReady50": 1000, "drained50": 0, "avgMinTail": 0.4315212821666365, "avgCareMissed": 170.878 }
};

const ROBUST_CASES = {
  "default:any-to-current": {
    "preset": "default",
    "left": "any",
    "right": "current",
    "rows": [
      {
        "start": 7001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.017266295938333464,
        "minTail.se": 0.001512050785231298,
        "careMissed.difference": -8.747,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 114.512,
        "overstayTicks.meanB": 210.348,
        "staleHandoffs.meanA": 4.709,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 328,
        "drainedB": 503,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 13001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.021165868673496895,
        "minTail.se": 0.0015756190094923083,
        "careMissed.difference": -8.925,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 114.372,
        "overstayTicks.meanB": 210.568,
        "staleHandoffs.meanA": 4.536,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 310,
        "drainedB": 529,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 23001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.01967957849982805,
        "minTail.se": 0.0014981488798874783,
        "careMissed.difference": -8.769,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 113.105,
        "overstayTicks.meanB": 210.098,
        "staleHandoffs.meanA": 4.468,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 312,
        "drainedB": 505,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 37001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.016331048176544946,
        "minTail.se": 0.0014729081038759298,
        "careMissed.difference": -8.366,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 113.17,
        "overstayTicks.meanB": 207.148,
        "staleHandoffs.meanA": 4.497,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 324,
        "drainedB": 481,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 51001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.02037836612188966,
        "minTail.se": 0.0015026074328747406,
        "careMissed.difference": -9.149,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 112.374,
        "overstayTicks.meanB": 212.14,
        "staleHandoffs.meanA": 4.607,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 296,
        "drainedB": 511,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 73001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.02105164904581924,
        "minTail.se": 0.0015091784771016988,
        "careMissed.difference": -8.979,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 111.069,
        "overstayTicks.meanB": 209.519,
        "staleHandoffs.meanA": 4.61,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 304,
        "drainedB": 521,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 91001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.018653284684647574,
        "minTail.se": 0.001526008241769971,
        "careMissed.difference": -9.13,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 112.778,
        "overstayTicks.meanB": 214.048,
        "staleHandoffs.meanA": 4.649,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 303,
        "drainedB": 491,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 120001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.019756945748753165,
        "minTail.se": 0.001575095506566147,
        "careMissed.difference": -8.997,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 112.927,
        "overstayTicks.meanB": 208.915,
        "staleHandoffs.meanA": 4.567,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 298,
        "drainedB": 494,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      }
    ]
  },
  "default:dated-to-reclaim": {
    "preset": "default",
    "left": "dated",
    "right": "reclaim",
    "rows": [
      {
        "start": 7001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.044962997847273985,
        "minTail.se": 0.0011838480615874885,
        "careMissed.difference": 34.876,
        "unownedTicks.meanA": 404.652,
        "unownedTicks.meanB": 70.785,
        "staleHandoffs.meanA": 1.52,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 979,
        "drainedB": 556,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 13001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.04491257189377658,
        "minTail.se": 0.0011579145502424023,
        "careMissed.difference": 34.576,
        "unownedTicks.meanA": 405.342,
        "unownedTicks.meanB": 71.631,
        "staleHandoffs.meanA": 1.448,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 991,
        "drainedB": 569,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 23001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.04478671265892383,
        "minTail.se": 0.0012402285824351213,
        "careMissed.difference": 34.587,
        "unownedTicks.meanA": 404.019,
        "unownedTicks.meanB": 71.287,
        "staleHandoffs.meanA": 1.492,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 984,
        "drainedB": 566,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 37001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.04591920962565262,
        "minTail.se": 0.0011798094634524704,
        "careMissed.difference": 34.499,
        "unownedTicks.meanA": 400.414,
        "unownedTicks.meanB": 71.015,
        "staleHandoffs.meanA": 1.525,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 983,
        "drainedB": 555,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 51001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.04466981215096845,
        "minTail.se": 0.001146501277197204,
        "careMissed.difference": 35.312,
        "unownedTicks.meanA": 406.129,
        "unownedTicks.meanB": 70.86,
        "staleHandoffs.meanA": 1.492,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 985,
        "drainedB": 600,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 73001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.044065423223633375,
        "minTail.se": 0.001175424270846115,
        "careMissed.difference": 34.38,
        "unownedTicks.meanA": 399.04,
        "unownedTicks.meanB": 71.386,
        "staleHandoffs.meanA": 1.556,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 980,
        "drainedB": 563,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 91001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.04645970980884772,
        "minTail.se": 0.0011227759484243596,
        "careMissed.difference": 35.288,
        "unownedTicks.meanA": 407.461,
        "unownedTicks.meanB": 70.993,
        "staleHandoffs.meanA": 1.488,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 994,
        "drainedB": 554,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      },
      {
        "start": 120001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": 0.045176480442468935,
        "minTail.se": 0.0011513887923289578,
        "careMissed.difference": 35.093,
        "unownedTicks.meanA": 406.189,
        "unownedTicks.meanB": 71.11,
        "staleHandoffs.meanA": 1.475,
        "staleHandoffs.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 989,
        "drainedB": 571,
        "maxUnownedGapA": 541,
        "maxUnownedGapB": 6
      }
    ]
  },
  "default:current-to-reclaim": {
    "preset": "default",
    "left": "current",
    "right": "reclaim",
    "rows": [
      {
        "start": 7001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00021998712023046148,
        "minTail.se": 0.0015990696071092542,
        "careMissed.difference": 8.253,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 70.785,
        "overstayTicks.meanA": 210.348,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 503,
        "drainedB": 556,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 13001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.0018934017340199625,
        "minTail.se": 0.0015812806686561149,
        "careMissed.difference": 7.927,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 71.631,
        "overstayTicks.meanA": 210.568,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 529,
        "drainedB": 569,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 23001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.0014226622548677874,
        "minTail.se": 0.0016570969024200385,
        "careMissed.difference": 7.806,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 71.287,
        "overstayTicks.meanA": 210.098,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 505,
        "drainedB": 566,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 37001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": -0.00042108484968951196,
        "minTail.se": 0.0015461852204719344,
        "careMissed.difference": 7.98,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 71.015,
        "overstayTicks.meanA": 207.148,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 481,
        "drainedB": 555,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 51001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.0005128888099698934,
        "minTail.se": 0.0016525156529488773,
        "careMissed.difference": 8.474,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 70.86,
        "overstayTicks.meanA": 212.14,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 511,
        "drainedB": 600,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 73001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.0015165077675120377,
        "minTail.se": 0.0016123038100605348,
        "careMissed.difference": 8.125,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 71.386,
        "overstayTicks.meanA": 209.519,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 521,
        "drainedB": 563,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 91001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.001001088828603015,
        "minTail.se": 0.001587100284871079,
        "careMissed.difference": 8.521,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 70.993,
        "overstayTicks.meanA": 214.048,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 491,
        "drainedB": 554,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 120001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00039768704548969077,
        "minTail.se": 0.0016319484776467054,
        "careMissed.difference": 8.248,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 71.11,
        "overstayTicks.meanA": 208.915,
        "overstayTicks.meanB": 0,
        "allReadyA": 0,
        "allReadyB": 0,
        "drainedA": 494,
        "drainedB": 571,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      }
    ]
  },
  "freeberth:any-to-current": {
    "preset": "freeberth",
    "left": "any",
    "right": "current",
    "rows": [
      {
        "start": 7001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.00016033054189145391,
        "minTail.se": 0.000041621270315909956,
        "careMissed.difference": 0.633,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 14.661,
        "overstayTicks.meanB": 57.813,
        "staleHandoffs.meanA": 7.395,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 13001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.0001383758642172272,
        "minTail.se": 0.000041594759446530736,
        "careMissed.difference": 0.613,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 15.089,
        "overstayTicks.meanB": 56.98,
        "staleHandoffs.meanA": 7.383,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 23001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.00008323430120243342,
        "minTail.se": 0.00004166038625268633,
        "careMissed.difference": 0.602,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 14.961,
        "overstayTicks.meanB": 57.056,
        "staleHandoffs.meanA": 7.423,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 37001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.00007325835757232174,
        "minTail.se": 0.000044044165839408524,
        "careMissed.difference": 0.626,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 14.909,
        "overstayTicks.meanB": 56.999,
        "staleHandoffs.meanA": 7.348,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 51001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.00025822117799977664,
        "minTail.se": 0.000040441072580500523,
        "careMissed.difference": 0.666,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 15.163,
        "overstayTicks.meanB": 57.976,
        "staleHandoffs.meanA": 7.287,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 73001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.00019557414046689707,
        "minTail.se": 0.000041731642463955555,
        "careMissed.difference": 0.632,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 15.183,
        "overstayTicks.meanB": 58.059,
        "staleHandoffs.meanA": 7.379,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 91001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.00008149826687502942,
        "minTail.se": 0.00004192802948134856,
        "careMissed.difference": 0.744,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 15.326,
        "overstayTicks.meanB": 58.815,
        "staleHandoffs.meanA": 7.376,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      },
      {
        "start": 120001,
        "count": 1000,
        "left": "any",
        "right": "current",
        "minTail.difference": -0.0001664223225711956,
        "minTail.se": 0.000042808383662771136,
        "careMissed.difference": 0.681,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 0,
        "overstayTicks.meanA": 15.393,
        "overstayTicks.meanB": 58.546,
        "staleHandoffs.meanA": 7.419,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 0
      }
    ]
  },
  "freeberth:dated-to-reclaim": {
    "preset": "freeberth",
    "left": "dated",
    "right": "reclaim",
    "rows": [
      {
        "start": 7001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.00029404298415671256,
        "minTail.se": 0.00004969617296244689,
        "careMissed.difference": 2.786,
        "unownedTicks.meanA": 20.659,
        "unownedTicks.meanB": 42.826,
        "staleHandoffs.meanA": 6.988,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 423,
        "maxUnownedGapB": 6
      },
      {
        "start": 13001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.0003541094645214699,
        "minTail.se": 0.00005161702582758172,
        "careMissed.difference": 2.779,
        "unownedTicks.meanA": 25.437,
        "unownedTicks.meanB": 42.829,
        "staleHandoffs.meanA": 6.936,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 422,
        "maxUnownedGapB": 6
      },
      {
        "start": 23001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.00027444557667194734,
        "minTail.se": 0.00005038450590660791,
        "careMissed.difference": 2.698,
        "unownedTicks.meanA": 22.724,
        "unownedTicks.meanB": 42.27,
        "staleHandoffs.meanA": 6.942,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 423,
        "maxUnownedGapB": 6
      },
      {
        "start": 37001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.00027497273719768236,
        "minTail.se": 0.00005072342582784579,
        "careMissed.difference": 2.728,
        "unownedTicks.meanA": 23.313,
        "unownedTicks.meanB": 42.653,
        "staleHandoffs.meanA": 6.919,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 481,
        "maxUnownedGapB": 6
      },
      {
        "start": 51001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.00030344862098444014,
        "minTail.se": 0.000050373873815940795,
        "careMissed.difference": 2.652,
        "unownedTicks.meanA": 21.019,
        "unownedTicks.meanB": 42.232,
        "staleHandoffs.meanA": 6.908,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 480,
        "maxUnownedGapB": 6
      },
      {
        "start": 73001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.00031302347123152196,
        "minTail.se": 0.00004889447605648217,
        "careMissed.difference": 2.749,
        "unownedTicks.meanA": 21.571,
        "unownedTicks.meanB": 42.835,
        "staleHandoffs.meanA": 6.963,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 423,
        "maxUnownedGapB": 6
      },
      {
        "start": 91001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.00026804740963507,
        "minTail.se": 0.00005019546726901219,
        "careMissed.difference": 2.782,
        "unownedTicks.meanA": 23.654,
        "unownedTicks.meanB": 43.139,
        "staleHandoffs.meanA": 6.92,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 482,
        "maxUnownedGapB": 6
      },
      {
        "start": 120001,
        "count": 1000,
        "left": "dated",
        "right": "reclaim",
        "minTail.difference": -0.0003105238196661585,
        "minTail.se": 0.00004861327221396678,
        "careMissed.difference": 2.775,
        "unownedTicks.meanA": 22.488,
        "unownedTicks.meanB": 43.039,
        "staleHandoffs.meanA": 7.021,
        "staleHandoffs.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 478,
        "maxUnownedGapB": 6
      }
    ]
  },
  "freeberth:current-to-reclaim": {
    "preset": "freeberth",
    "left": "current",
    "right": "reclaim",
    "rows": [
      {
        "start": 7001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00015319823878165757,
        "minTail.se": 0.00004140079350507778,
        "careMissed.difference": 1.73,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 42.826,
        "overstayTicks.meanA": 57.813,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 13001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00006831224816732318,
        "minTail.se": 0.00004242615065428239,
        "careMissed.difference": 1.717,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 42.829,
        "overstayTicks.meanA": 56.98,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 23001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00010426851043255415,
        "minTail.se": 0.00004314822964568944,
        "careMissed.difference": 1.669,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 42.27,
        "overstayTicks.meanA": 57.056,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 37001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00005123970920250509,
        "minTail.se": 0.00004169411685833725,
        "careMissed.difference": 1.662,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 42.653,
        "overstayTicks.meanA": 56.999,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 51001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.0001541132325157909,
        "minTail.se": 0.00004235856540130441,
        "careMissed.difference": 1.61,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 42.232,
        "overstayTicks.meanA": 57.976,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 73001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00007516287217195839,
        "minTail.se": 0.000042543713142027645,
        "careMissed.difference": 1.694,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 42.835,
        "overstayTicks.meanA": 58.059,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 91001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.000042800241787824486,
        "minTail.se": 0.00004107759653774118,
        "careMissed.difference": 1.671,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 43.139,
        "overstayTicks.meanA": 58.815,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      },
      {
        "start": 120001,
        "count": 1000,
        "left": "current",
        "right": "reclaim",
        "minTail.difference": 0.00012051867489457602,
        "minTail.se": 0.00004216722866864067,
        "careMissed.difference": 1.695,
        "unownedTicks.meanA": 0,
        "unownedTicks.meanB": 43.039,
        "overstayTicks.meanA": 58.546,
        "overstayTicks.meanB": 0,
        "allReadyA": 1000,
        "allReadyB": 1000,
        "drainedA": 0,
        "drainedB": 0,
        "maxUnownedGapA": 0,
        "maxUnownedGapB": 6
      }
    ]
  }
};

function assertSummary(actual, expected, label) {
  SUMMARY_FIELDS.forEach(function (key) {
    if (INTEGER_SUMMARY_FIELDS.has(key)) {
      assert.strictEqual(actual[key], expected[key], label + '/' + key);
    } else {
      near(actual[key], expected[key], 1e-12, label + '/' + key);
    }
  });
}

const CONTROL_SUMMARY_FIELDS = ['allReady50', 'drained50', 'avgMinTail', 'avgCareMissed'];
function assertControlSummary(actual, expected, label) {
  CONTROL_SUMMARY_FIELDS.forEach(function (key) {
    if (INTEGER_SUMMARY_FIELDS.has(key)) {
      assert.strictEqual(actual[key], expected[key], label + '/' + key);
    } else {
      near(actual[key], expected[key], 1e-12, label + '/' + key);
    }
  });
}

function assertConservation(w) {
  const p = w.config;
  const label = w.mode + '/seed' + p.seed;
  assert.strictEqual(w.location, 0, label + '/stationary location');
  near(w.budgetError, 0, 1e-9, label + '/budget');
  assert.strictEqual(sum(w.accountableTicks) + w.unownedTicks, p.ticks, label + '/accountable ticks');
  assert.strictEqual(w.careServed + w.careMissed, p.ticks, label + '/care ticks');
  assert.strictEqual(w.berthServed + w.berthMissed, p.ticks, label + '/berth ticks');
  assert.strictEqual(w.noticeAttempts, w.noticesPublished + w.noticesUnfunded, label + '/notice attempts');
  assert.strictEqual(w.noticesPublished, w.noticesReceived + w.noticesInFlight, label + '/notice wire');
  assert.strictEqual(w.acceptanceAttempts, w.acceptancesSent + w.acceptancesUnfunded, label + '/answer attempts');
  assert.strictEqual(w.acceptancesSent, w.acceptancesReturned + w.acceptancesInFlight, label + '/answer wire');
  near(w.serviceCostPaid, w.careServed * p.cost, 1e-9, label + '/service cost');
  near(w.remoteCostPaid, w.careRemote * p.remoteCost, 1e-9, label + '/remote cost');
  near(w.berthCostPaid, w.berthServed * p.berthCost, 1e-9, label + '/berth cost');
  near(w.noticeCostPaid, w.noticesPublished * p.noticeCost, 1e-9, label + '/notice cost');
  near(w.answerCostPaid, w.acceptancesSent * p.answerCost, 1e-9, label + '/answer cost');
  near(sum(w.servicePaidBy), w.serviceCostPaid + w.remoteCostPaid, 1e-9, label + '/service ledger');
  near(sum(w.berthPaidBy), w.berthCostPaid, 1e-9, label + '/berth ledger');
  near(sum(w.noticePaidBy), w.noticeCostPaid, 1e-9, label + '/notice ledger');
  near(sum(w.answerPaidBy), w.answerCostPaid, 1e-9, label + '/answer ledger');
  near(w.totalCostPaid, w.serviceCostPaid + w.remoteCostPaid + w.berthCostPaid +
    w.noticeCostPaid + w.answerCostPaid, 1e-9, label + '/total cost');
  assert.ok(w.final.every(function (x) { return x >= 0 && x <= M.MAX_STORE; }), label + '/final bounds');
  assert.ok(w.tail.every(function (x) { return x >= 0 && x <= M.MAX_STORE; }), label + '/tail bounds');
  assert.strictEqual(w.allReady50, w.minTail >= M.FLOOR, label + '/ready definition');
  assert.strictEqual(w.drained50, w.minTail < M.DRAINED, label + '/drained definition');
  assert.strictEqual(w.nearFinal, w.minFinal < M.NEAR, label + '/near final definition');
  assert.strictEqual(w.near50, w.minTail < M.NEAR, label + '/near tail definition');
  assert.ok(w.staleHandoffs <= w.handoffs, label + '/stale handoff bound');
  assert.ok(w.maxUnownedGap <= w.unownedTicks, label + '/gap bound');
  assert.ok(w.lateAfterReclaim <= w.orphanReturns, label + '/orphaned watermark return bound');
  if (w.mode === 'bound' || w.mode === 'any' || w.mode === 'current') {
    assert.strictEqual(w.unownedTicks, 0, label + '/no unowned ledger ticks');
  }
  if (w.mode === 'bound' || w.mode === 'current' || w.mode === 'reclaim') {
    assert.strictEqual(w.staleHandoffs, 0, label + '/no stale handoffs');
  }
  if (w.mode === 'bound') {
    assert.strictEqual(w.noticesPublished, 0, label + '/bound notices');
    assert.strictEqual(w.handoffs, 0, label + '/bound handoffs');
    assert.strictEqual(w.accountable, 0, label + '/bound keeper');
  }
  if (w.mode === 'reclaim') {
    assert.ok(w.maxUnownedGap <= p.reclaimAfter, label + '/reclaim gap');
  }
}

const HAND = {
  seed: 41, ticks: 16, shores: 4,
  start: 0.70, startSpread: 0, fallow: 0.70, lastFallow: 0.70,
  fallowRate: 0, reserve: 0, willing: 4,
  cost: 0, berthCost: 0, remoteCost: 0, noticeCost: 0, answerCost: 0,
  term: 2, noticeLead: 5, retryGap: 12, resignBelow: 1,
  canRefuse: false, serviceLease: 1,
  noticeMinLag: 2, noticeMaxLag: 2, returnMinLag: 7, returnMaxLag: 7,
  reviseAfter: 3, maxRevisions: 1, reclaimAfter: 10, maxHandoffs: 1
};

const PRE_REVISION = {
  seed: 113, ticks: 21, shores: 4,
  start: 0.70, startSpread: 0, fallow: 0.70, lastFallow: 0.70,
  fallowRate: 0, reserve: 0, willing: 4,
  cost: 0, berthCost: 0, remoteCost: 0, noticeCost: 0, answerCost: 0,
  term: 2, noticeLead: 12, retryGap: 12, resignBelow: 1,
  canRefuse: false, serviceLease: 1,
  noticeMinLag: 2, noticeMaxLag: 2, returnMinLag: 2, returnMaxLag: 12,
  reviseAfter: 5, maxRevisions: 1, reclaimAfter: 10, maxHandoffs: 1
};

function pairBlock(start, count, preset, left, right) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const cfg = Object.assign({}, preset, { seed: start + i });
    rows.push({
      a: M.runWorld(left, cfg, false),
      b: M.runWorld(right, cfg, false)
    });
  }
  function stat(get) {
    const diffs = rows.map(function (r) { return get(r.b) - get(r.a); });
    const meanA = rows.reduce(function (s, r) { return s + get(r.a); }, 0) / count;
    const meanB = rows.reduce(function (s, r) { return s + get(r.b); }, 0) / count;
    const difference = diffs.reduce(function (s, x) { return s + x; }, 0) / count;
    const variance = diffs.reduce(function (s, x) {
      return s + Math.pow(x - difference, 2);
    }, 0) / (count - 1);
    let higher = 0, lower = 0, equal = 0;
    diffs.forEach(function (d) {
      if (d > 1e-12) higher++;
      else if (d < -1e-12) lower++;
      else equal++;
    });
    return {
      meanA: meanA, meanB: meanB, difference: difference,
      se: Math.sqrt(variance / count), higher: higher, lower: lower, equal: equal
    };
  }
  return {
    start: start, count: count, left: left, right: right,
    minTail: stat(function (r) { return r.minTail; }),
    careMissed: stat(function (r) { return r.careMissed; }),
    unownedTicks: stat(function (r) { return r.unownedTicks; }),
    overstayTicks: stat(function (r) { return r.overstayTicks; }),
    staleHandoffs: stat(function (r) { return r.staleHandoffs; }),
    handoffs: stat(function (r) { return r.handoffs; }),
    reclaims: stat(function (r) { return r.reclaims; }),
    allReadyA: rows.filter(function (r) { return r.a.allReady50; }).length,
    allReadyB: rows.filter(function (r) { return r.b.allReady50; }).length,
    drainedA: rows.filter(function (r) { return r.a.drained50; }).length,
    drainedB: rows.filter(function (r) { return r.b.drained50; }).length,
    nearFinalA: rows.filter(function (r) { return r.a.nearFinal; }).length,
    nearFinalB: rows.filter(function (r) { return r.b.nearFinal; }).length,
    maxUnownedGapA: Math.max.apply(null, rows.map(function (r) { return r.a.maxUnownedGap; })),
    maxUnownedGapB: Math.max.apply(null, rows.map(function (r) { return r.b.maxUnownedGap; })),
    worstBudgetError: Math.max.apply(null, rows.flatMap(function (r) {
      return [Math.abs(r.a.budgetError), Math.abs(r.b.budgetError)];
    }))
  };
}

// Canonical floor, replenishment, and keyed carrier draws.
check('floor is 11/26', function () {
  near(M.FLOOR, 11 / 26);
});
check('default ring ceiling is four times the signed fallow surplus', function () {
  near(M.ringCeiling(M.DEFAULT_CONFIG), 4 * 0.012 * (0.62 - 11 / 26));
  near(M.ringCeiling(M.DEFAULT_CONFIG), 0.009452307692307692);
});
check('ring ceiling reflects an uneven last shore', function () {
  const expected = 3 * 0.012 * (0.62 - 11 / 26) + 0.012 * (0.40 - 11 / 26);
  near(M.ringCeiling({ lastFallow: 0.40 }), expected);
});
check('keyed notice and return tags are deterministic and separately bound lag', function () {
  near(M.keyed(41, 1, 17), 0.622654011240229);
  near(M.keyed(41, 1, 29), 0.5427948033902794);
  assert.strictEqual(M.lagFor(41, 1, 17, 3, 9), 7);
  assert.strictEqual(M.lagFor(41, 1, 29, 3, 9), 6);
  assert.strictEqual(M.lagFor(41, 2, 17, 3, 9), 3);
  assert.strictEqual(M.lagFor(41, 2, 29, 3, 9), 7);
  assert.strictEqual(M.lagFor(113, 1, 29, 2, 12), 2);
  assert.strictEqual(M.lagFor(113, 2, 29, 2, 12), 12);
  for (let seq = 1; seq <= 100; seq++) {
    const a = M.lagFor(41, seq, 17, 3, 9);
    const b = M.lagFor(41, seq, 29, 3, 9);
    assert.strictEqual(a, M.lagFor(41, seq, 17, 3, 9));
    assert.ok(a >= 3 && a <= 9 && Number.isInteger(a));
    assert.ok(b >= 3 && b <= 9 && Number.isInteger(b));
  }
});
check('normalizeConfig preserves explicit zeros and false', function () {
  const c = M.normalizeConfig({
    seed: 0, start: 0, startSpread: 0, fallowRate: 0, reserve: 0,
    willing: 0, cost: 0, berthCost: 0, remoteCost: 0,
    noticeCost: 0, answerCost: 0, term: 0, noticeLead: 0,
    noticeMinLag: 0, noticeMaxLag: 0, returnMinLag: 0, returnMaxLag: 0,
    reviseAfter: 0, maxRevisions: 0, reclaimAfter: 0, maxHandoffs: 0,
    resignBelow: 0, canRefuse: false
  });
  Object.keys(c).forEach(function (key) {
    if (key !== 'shores' && key !== 'ticks' && key !== 'fallow' &&
        key !== 'lastFallow' && key !== 'retryGap' && key !== 'serviceLease' &&
        key !== 'canRefuse') {
      assert.strictEqual(c[key], 0, key);
    }
  });
  assert.strictEqual(c.canRefuse, false);
});
check('normalizeConfig clamps counts and orders lag bounds', function () {
  const c = M.normalizeConfig({
    ticks: 1, shores: 2, term: -3, retryGap: 0,
    noticeMinLag: 50, noticeMaxLag: 2, returnMinLag: 40, returnMaxLag: 1,
    maxRevisions: 9, reclaimAfter: -2, maxHandoffs: -1
  });
  assert.strictEqual(c.ticks, 10);
  assert.strictEqual(c.shores, 3);
  assert.strictEqual(c.term, 0);
  assert.strictEqual(c.retryGap, 1);
  assert.strictEqual(c.noticeMinLag, 50);
  assert.strictEqual(c.noticeMaxLag, 50);
  assert.strictEqual(c.returnMinLag, 40);
  assert.strictEqual(c.returnMaxLag, 40);
  assert.strictEqual(c.maxRevisions, 4);
  assert.strictEqual(c.reclaimAfter, 0);
  assert.strictEqual(c.maxHandoffs, 0);
  assert.strictEqual(M.normalizeConfig({ ticks: 9999, shores: 9 }).ticks, 1200);
  assert.strictEqual(M.normalizeConfig({ ticks: 9999, shores: 9 }).shores, 6);
});
check('zero-cost bound ground follows exact fallow relaxation', function () {
  const ticks = 100;
  const w = M.runWorld('bound', {
    ticks: ticks, start: 0.20, startSpread: 0,
    fallow: 0.62, lastFallow: 0.62, fallowRate: 0.012,
    reserve: 0, cost: 0, berthCost: 0, remoteCost: 0,
    noticeCost: 0, answerCost: 0
  }, true);
  const expected = 0.62 - 0.42 * Math.pow(1 - 0.012, ticks);
  w.final.forEach(function (v) { near(v, expected); });
  assert.strictEqual(w.careServed, ticks);
  assert.strictEqual(w.berthServed, ticks);
  near(w.budgetError, 0);
});
check('all worlds equal Bound when the term exceeds the horizon', function () {
  const res = M.runAll({ term: 1000, ticks: 20 }, true);
  const base = stripMode(res.bound);
  ['dated', 'any', 'current', 'reclaim'].forEach(function (mode) {
    assert.deepStrictEqual(stripMode(res[mode]), base, mode);
  });
});

// Hand-traced crossing: v1 returns stale at tick 12, v2 returns at tick 15.
check('hand-traced Bound never publishes', function () {
  const w = M.runWorld('bound', HAND, true);
  assertConservation(w);
  assert.strictEqual(w.accountable, 0);
  assert.strictEqual(w.noticesPublished, 0);
  assert.strictEqual(w.handoffs, 0);
  assert.strictEqual(w.crossingTicks, 0);
});
check('hand-traced Dated releases at tick 11 and accepts stale v1 at tick 12', function () {
  const w = M.runWorld('dated', HAND, true);
  assertConservation(w);
  assert.strictEqual(w.unownedTicks, 1);
  assert.strictEqual(w.maxUnownedGap, 1);
  assert.strictEqual(w.handoffs, 1);
  assert.strictEqual(w.staleHandoffs, 1);
  assert.strictEqual(w.staleReturns, 1);
  assert.strictEqual(w.orphanReturns, 1);
  assert.strictEqual(w.crossingTicks, 2);
  assert.strictEqual(w.crossingEvents, 1);
  assert.strictEqual(eventAt(w, 'release', 11).seq, 2);
  const handoff = eventAt(w, 'handoff', 12);
  assert.strictEqual(handoff.seq, 1);
  assert.strictEqual(handoff.version, 1);
  assert.strictEqual(handoff.stale, true);
  assert.strictEqual(eventAt(w, 'orphan_return', 15).seq, 2);
});
check('hand-traced Any avoids unowned time by accepting stale v1', function () {
  const w = M.runWorld('any', HAND, true);
  assertConservation(w);
  assert.strictEqual(w.unownedTicks, 0);
  assert.strictEqual(w.overstayTicks, 1);
  assert.strictEqual(w.handoffs, 1);
  assert.strictEqual(w.staleHandoffs, 1);
  assert.strictEqual(w.staleReturns, 1);
  assert.strictEqual(w.orphanReturns, 1);
  assert.strictEqual(w.crossingTicks, 2);
  assert.strictEqual(w.crossingEvents, 1);
  assert.strictEqual(eventAt(w, 'overstay', 11).seq, 2);
  assert.strictEqual(eventAt(w, 'handoff', 12).stale, true);
});
check('hand-traced Current rejects stale v1 and transfers exact v2 at tick 15', function () {
  const w = M.runWorld('current', HAND, true);
  assertConservation(w);
  assert.strictEqual(w.unownedTicks, 0);
  assert.strictEqual(w.overstayTicks, 4);
  assert.strictEqual(w.handoffs, 1);
  assert.strictEqual(w.staleHandoffs, 0);
  assert.strictEqual(w.staleReturns, 1);
  assert.strictEqual(w.orphanReturns, 0);
  assert.strictEqual(w.crossingTicks, 2);
  assert.strictEqual(w.crossingEvents, 1);
  assert.strictEqual(eventAt(w, 'stale_return', 12).seq, 1);
  const handoff = eventAt(w, 'handoff', 15);
  assert.strictEqual(handoff.seq, 2);
  assert.strictEqual(handoff.stale, false);
});
check('hand-traced Reclaim waits through four unowned ticks for exact v2', function () {
  const w = M.runWorld('reclaim', HAND, true);
  assertConservation(w);
  assert.strictEqual(w.unownedTicks, 4);
  assert.strictEqual(w.maxUnownedGap, 4);
  assert.strictEqual(w.reclaims, 0);
  assert.strictEqual(w.handoffs, 1);
  assert.strictEqual(w.staleHandoffs, 0);
  assert.strictEqual(w.staleReturns, 1);
  assert.strictEqual(w.orphanReturns, 0);
  assert.strictEqual(eventAt(w, 'release', 11).seq, 2);
  assert.strictEqual(eventAt(w, 'handoff', 15).seq, 2);
});
check('hand-traced reclaim deadline invalidates late returns and labels the watermark diagnostically', function () {
  const w = M.runWorld('reclaim', Object.assign({}, HAND, { reclaimAfter: 2 }), true);
  assertConservation(w);
  assert.strictEqual(w.unownedTicks, 2);
  assert.strictEqual(w.maxUnownedGap, 2);
  assert.strictEqual(w.reclaims, 1);
  assert.strictEqual(w.handoffs, 0);
  assert.strictEqual(w.accountable, 0);
  assert.strictEqual(w.lateAfterReclaim, 1);
  assert.strictEqual(w.orphanReturns, 1);
  assert.strictEqual(eventAt(w, 'reclaim', 13).seq, 2);
  assert.strictEqual(eventAt(w, 'orphan_return', 15).seq, 2);

  // The watermark is global, not a term-local proof of attribution. Sequence
  // 45 belongs to a term that handed off on sequence 46 before the later
  // reclaim; its return is still correctly rejected and counted as orphaned.
  const edge = M.runWorld('reclaim', Object.assign({}, M.DEFAULT_CONFIG, {
    seed: 441, term: 0, noticeLead: 4, reclaimAfter: 6,
    returnMinLag: 3, returnMaxLag: 20
  }), true);
  assertConservation(edge);
  assert.strictEqual(eventAt(edge, 'handoff', 538).seq, 46);
  assert.strictEqual(eventAt(edge, 'reclaim', 551).seq, 48);
  assert.strictEqual(eventAt(edge, 'orphan_return', 552).seq, 45);
  assert.ok(edge.lateAfterReclaim >= 1);
});

// Regression: v1 returns exactly at tick 7, before the tick-8 revision.
// Reclaim must clear that stored yes. Dated deliberately retains it.
check('pre-revision exact return transfers immediately in Any and Current', function () {
  ['any', 'current'].forEach(function (mode) {
    const w = M.runWorld(mode, PRE_REVISION, true);
    assertConservation(w);
    assert.strictEqual(w.noticesPublished, 1);
    assert.strictEqual(w.revisions, 0);
    assert.strictEqual(w.handoffs, 1);
    assert.strictEqual(w.staleHandoffs, 0);
    assert.strictEqual(eventAt(w, 'handoff', 7).seq, 1);
  });
});
check('Dated retains the pre-revision return as its stale counterexample', function () {
  const w = M.runWorld('dated', PRE_REVISION, true);
  assertConservation(w);
  assert.strictEqual(w.noticesPublished, 2);
  assert.strictEqual(w.revisions, 1);
  assert.strictEqual(w.acceptancesReturned, 1);
  assert.strictEqual(w.acceptancesInFlight, 1);
  assert.strictEqual(w.handoffs, 1);
  assert.strictEqual(w.staleHandoffs, 1);
  const handoff = eventAt(w, 'handoff', 20);
  assert.strictEqual(handoff.seq, 1);
  assert.strictEqual(handoff.stale, true);
});
check('Reclaim forgets the pre-revision return and releases at revised end', function () {
  const w = M.runWorld('reclaim', PRE_REVISION, true);
  assertConservation(w);
  assert.strictEqual(w.noticesPublished, 2);
  assert.strictEqual(w.revisions, 1);
  assert.strictEqual(w.acceptancesReturned, 1);
  assert.strictEqual(w.acceptancesInFlight, 1);
  assert.strictEqual(w.handoffs, 0);
  assert.strictEqual(w.staleHandoffs, 0);
  assert.strictEqual(w.unownedTicks, 2);
  assert.strictEqual(w.accountable, -1);
  assert.strictEqual(eventAt(w, 'acceptance_returned', 7).exact, true);
  const original = w.events.find(function (e) { return e.kind === 'notice'; });
  const revision = eventAt(w, 'revision', 8);
  assert.strictEqual(revision.seq, 2);
  assert.strictEqual(revision.from, original.from);
  assert.strictEqual(revision.to, original.to);
  assert.notStrictEqual(revision.endTick, original.endTick);
  assert.strictEqual(eventAt(w, 'release', 20).seq, 2);
});

// Zero-lag and zero-lead publication resolves inside the dispatch tick.
check('instant compulsory coordination has identical non-bound economic results', function () {
  const cfg = Object.assign({}, HAND, {
    ticks: 16, noticeLead: 0, noticeMinLag: 0, noticeMaxLag: 0,
    returnMinLag: 0, returnMaxLag: 0, reviseAfter: 0,
    maxRevisions: 0, reclaimAfter: 0, maxHandoffs: 4,
    cost: 0.008, berthCost: 0.004, remoteCost: 0.001,
    noticeCost: 0.010, answerCost: 0.004
  });
  const res = M.runAll(cfg, true);
  const keys = [
    'final', 'tail', 'minTail', 'minFinal', 'accountable', 'keeper',
    'accountableTicks', 'careServed', 'careMissed', 'berthServed',
    'berthMissed', 'serviceCostPaid', 'remoteCostPaid', 'berthCostPaid',
    'noticeCostPaid', 'answerCostPaid', 'totalCostPaid', 'handoffs',
    'staleHandoffs', 'unownedTicks', 'maxUnownedGap', 'overstayTicks',
    'reclaims', 'noticesPublished', 'acceptancesSent', 'acceptancesReturned'
  ];
  const expected = pick(res.dated, keys);
  ['any', 'current', 'reclaim'].forEach(function (mode) {
    assert.deepStrictEqual(pick(res[mode], keys), expected, mode);
    assert.strictEqual(res[mode].handoffs, 4);
    assert.strictEqual(res[mode].unownedTicks, 0);
    assert.strictEqual(res[mode].overstayTicks, 0);
    assertConservation(res[mode]);
  });
  assert.strictEqual(res.bound.handoffs, 0);
  assert.strictEqual(res.bound.noticesPublished, 0);
});

// Funding and refusal are separate from delivery and accountability.
check('unfunded notices are not published and retry after the gap', function () {
  const cfg = {
    ticks: 10, start: 0, startSpread: 0, fallowRate: 0, reserve: 0,
    cost: 0, berthCost: 0, remoteCost: 0, noticeCost: 0.01,
    answerCost: 0, term: 1, retryGap: 2, canRefuse: false
  };
  ['dated', 'any', 'current', 'reclaim'].forEach(function (mode) {
    const w = M.runWorld(mode, cfg, true);
    assertConservation(w);
    assert.strictEqual(w.noticeAttempts, 5);
    assert.strictEqual(w.noticesUnfunded, 5);
    assert.strictEqual(w.noticesPublished, 0);
    assert.strictEqual(w.handoffs, 0);
    [2, 4, 6, 8, 10].forEach(function (tick) {
      assert.strictEqual(eventAt(w, 'unfunded_notice', tick).from, 0);
    });
  });
});
check('a compulsory but unfunded acceptance is attempted and not sent', function () {
  const cfg = {
    ticks: 10, shores: 4, start: 0.20, startSpread: 0.20,
    fallowRate: 0, reserve: 0, willing: 4,
    cost: 0, berthCost: 0, remoteCost: 0,
    noticeCost: 0.01, answerCost: 0.50, term: 1, noticeLead: 5,
    noticeMinLag: 1, noticeMaxLag: 1, returnMinLag: 1, returnMaxLag: 1,
    maxRevisions: 0, canRefuse: false
  };
  ['dated', 'any', 'current', 'reclaim'].forEach(function (mode) {
    const w = M.runWorld(mode, cfg, true);
    assertConservation(w);
    assert.strictEqual(w.noticesPublished, 1);
    assert.strictEqual(w.acceptanceAttempts, 1);
    assert.strictEqual(w.acceptancesUnfunded, 1);
    assert.strictEqual(w.acceptancesSent, 0);
    assert.strictEqual(w.candidateRefusals, 0);
    assert.strictEqual(w.handoffs, 0);
    assert.strictEqual(eventAt(w, 'unfunded_acceptance', 3).to, 1);
  });
});
check('an optional successor refuses before an acceptance attempt', function () {
  const cfg = {
    ticks: 10, shores: 4, start: 0.20, startSpread: 0.20,
    fallowRate: 0, reserve: 0, willing: 4,
    cost: 0, berthCost: 0, remoteCost: 0,
    noticeCost: 0.01, answerCost: 0.50, term: 1, noticeLead: 5,
    noticeMinLag: 1, noticeMaxLag: 1, returnMinLag: 1, returnMaxLag: 1,
    maxRevisions: 0, canRefuse: true
  };
  const w = M.runWorld('current', cfg, true);
  assertConservation(w);
  assert.strictEqual(w.candidateRefusals, 1);
  assert.strictEqual(w.acceptanceAttempts, 0);
  assert.strictEqual(w.acceptancesUnfunded, 0);
  assert.strictEqual(w.acceptancesSent, 0);
  assert.strictEqual(eventAt(w, 'refusal', 3).to, 1);
  assert.strictEqual(w.events.filter(function (e) { return e.kind === 'acceptance_sent'; }).length, 0);
  assert.strictEqual(w.events.filter(function (e) { return e.kind === 'refusal_sent'; }).length, 0);
});
check('zero willing shores leaves every care occasion unfunded', function () {
  const w = M.runWorld('bound', { willing: 0, ticks: 100 }, false);
  assertConservation(w);
  assert.strictEqual(w.careMissed, 100);
  assert.strictEqual(w.careServed, 0);
  assert.strictEqual(w.maxGap, 100);
});
check('runAll is strictly deterministic', function () {
  assert.deepStrictEqual(M.runAll(M.DEFAULT_CONFIG, true), M.runAll(M.DEFAULT_CONFIG, true));
});
check('Free words equals Tight with both word fees set to zero', function () {
  const free = M.runAll(M.PRESETS.freewords, true);
  const zeroed = M.runAll(Object.assign({}, M.PRESETS.tight, {
    noticeCost: 0, answerCost: 0
  }), true);
  assert.deepStrictEqual(free, zeroed);
});

// Every preset and mode conserves stock, ticks, messages, and attributed costs.
Object.keys(M.PRESETS).forEach(function (presetKey) {
  const res = M.runAll(M.PRESETS[presetKey], false);
  M.MODES.forEach(function (mode) {
    check(presetKey + '/' + mode + ': conservation and policy invariants', function () {
      assertConservation(res[mode]);
    });
  });
});

// Exact published ensemble figures. Long and robust modes recompute 1,000 fields.
const default24 = M.runBatch(M.DEFAULT_CONFIG, 24);
M.MODES.forEach(function (mode) {
  check('default 24/' + mode + ': exact published summary', function () {
    assertSummary(default24.modes[mode], DEFAULT_24[mode], 'default24/' + mode);
  });
});

const LONG = process.env.RETURN_LONG === '1';
const ROBUST = process.env.RETURN_ROBUST === '1';
if (LONG || ROBUST) {
  const default1000 = M.runBatch(M.DEFAULT_CONFIG, 1000);
  const freeberth1000 = M.runBatch(M.PRESETS.freeberth, 1000);
  const sustainable1000 = M.runBatch(M.PRESETS.sustainable, 1000);
  const constantBill1000 = M.runBatch(Object.assign({}, M.DEFAULT_CONFIG, {
    cost: 0.012, berthCost: 0
  }), 1000);
  M.MODES.forEach(function (mode) {
    check('default 1000/' + mode + ': exact published summary', function () {
      assertSummary(default1000.modes[mode], DEFAULT_1000[mode], 'default1000/' + mode);
    });
    check('free berth 1000/' + mode + ': exact published summary', function () {
      assertSummary(freeberth1000.modes[mode], FREEBERTH_1000[mode], 'freeberth1000/' + mode);
    });
    check('below ceiling 1000/' + mode + ': exact published control', function () {
      assertControlSummary(sustainable1000.modes[mode], SUSTAINABLE_1000[mode], 'sustainable1000/' + mode);
    });
    check('constant bill 1000/' + mode + ': exact published control', function () {
      assertControlSummary(constantBill1000.modes[mode], CONSTANT_BILL_1000[mode], 'constantBill1000/' + mode);
    });
  });
}

if (ROBUST) {
  const computed = {};
  Object.keys(ROBUST_CASES).forEach(function (key) {
    const spec = ROBUST_CASES[key];
    const preset = spec.preset === 'freeberth' ? M.PRESETS.freeberth : M.DEFAULT_CONFIG;
    computed[key] = [];
    spec.rows.forEach(function (expected) {
      check(key + '/seed' + expected.start + ': exact paired block', function () {
        const actual = pairBlock(expected.start, 1000, preset, spec.left, spec.right);
        computed[key].push(actual);
        Object.keys(expected).forEach(function (field) {
          if (field === 'start' || field === 'count' || field === 'left' || field === 'right') return;
          near(getPath(actual, field), expected[field], 1e-12, key + '/' + expected.start + '/' + field);
        });
        assert.ok(actual.worstBudgetError < 1e-9);
      });
    });
  });

  check('default Any versus Current keeps its signs in every fresh block', function () {
    computed['default:any-to-current'].forEach(function (r) {
      assert.ok(r.minTail.difference < 0);
      assert.ok(r.careMissed.difference < 0);
      assert.ok(r.drainedA < r.drainedB);
      assert.ok(r.staleHandoffs.meanA > 0);
      assert.strictEqual(r.staleHandoffs.meanB, 0);
      assert.strictEqual(r.unownedTicks.meanA, 0);
      assert.strictEqual(r.unownedTicks.meanB, 0);
    });
  });
  check('default Reclaim versus Dated bounds the gap but misses more care', function () {
    computed['default:dated-to-reclaim'].forEach(function (r) {
      assert.ok(r.minTail.difference > 0);
      assert.ok(r.careMissed.difference > 0);
      assert.ok(r.unownedTicks.meanA > r.unownedTicks.meanB);
      assert.ok(r.maxUnownedGapA > 6);
      assert.ok(r.maxUnownedGapB <= 6);
      assert.ok(r.staleHandoffs.meanA > 0);
      assert.strictEqual(r.staleHandoffs.meanB, 0);
    });
  });
  check('default Current versus Reclaim has a mixed mean-tail sign', function () {
    const rows = computed['default:current-to-reclaim'];
    assert.ok(rows.some(function (r) { return r.minTail.difference > 0; }));
    assert.ok(rows.some(function (r) { return r.minTail.difference < 0; }));
    rows.forEach(function (r) {
      assert.ok(r.careMissed.difference > 0);
      assert.ok(r.drainedA < r.drainedB);
      assert.strictEqual(r.unownedTicks.meanA, 0);
      assert.ok(r.unownedTicks.meanB > 0);
      assert.ok(r.overstayTicks.meanA > 0);
      assert.strictEqual(r.overstayTicks.meanB, 0);
    });
  });
  check('free berth Any versus Current reverses the missed-care sign', function () {
    computed['freeberth:any-to-current'].forEach(function (r) {
      assert.ok(r.minTail.difference < 0);
      assert.ok(r.careMissed.difference > 0);
      assert.strictEqual(r.allReadyA, 1000);
      assert.strictEqual(r.allReadyB, 1000);
      assert.strictEqual(r.drainedA, 0);
      assert.strictEqual(r.drainedB, 0);
      assert.ok(r.staleHandoffs.meanA > 0);
      assert.strictEqual(r.staleHandoffs.meanB, 0);
    });
  });
  check('free berth Reclaim versus Dated reverses tail and total-unowned signs', function () {
    computed['freeberth:dated-to-reclaim'].forEach(function (r) {
      assert.ok(r.minTail.difference < 0);
      assert.ok(r.careMissed.difference > 0);
      assert.ok(r.unownedTicks.meanA < r.unownedTicks.meanB);
      assert.ok(r.maxUnownedGapA > 6);
      assert.ok(r.maxUnownedGapB <= 6);
      assert.strictEqual(r.allReadyA, 1000);
      assert.strictEqual(r.allReadyB, 1000);
    });
  });
  check('free berth Current versus Reclaim keeps all fields ready', function () {
    computed['freeberth:current-to-reclaim'].forEach(function (r) {
      assert.ok(r.minTail.difference > 0);
      assert.ok(r.careMissed.difference > 0);
      assert.strictEqual(r.allReadyA, 1000);
      assert.strictEqual(r.allReadyB, 1000);
      assert.strictEqual(r.unownedTicks.meanA, 0);
      assert.ok(r.unownedTicks.meanB > 0);
      assert.ok(r.overstayTicks.meanA > 0);
      assert.strictEqual(r.overstayTicks.meanB, 0);
    });
  });
}

// Deterministic randomized configurations. Robust mode repeats the 500-config
// external run inside the shipped suite; the default run uses its first 80.
check('deterministic configuration fuzz conserves every world', function () {
  let state = 0x12345678;
  function rnd() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function pickOne(a) { return a[Math.floor(rnd() * a.length)]; }
  const configurations = ROBUST ? 500 : 80;
  let runs = 0;
  let worst = 0;
  for (let f = 0; f < configurations; f++) {
    const shores = 3 + Math.floor(rnd() * 4);
    const nmin = Math.floor(rnd() * 8);
    const nmax = nmin + Math.floor(rnd() * 8);
    const rmin = Math.floor(rnd() * 10);
    const rmax = rmin + Math.floor(rnd() * 10);
    const cfg = {
      seed: 1000 + f, ticks: 10 + Math.floor(rnd() * 191), shores: shores,
      start: rnd() * 0.95, startSpread: rnd() * 0.2,
      fallow: rnd() * 0.95, lastFallow: rnd() * 0.95,
      fallowRate: rnd() * 0.08, reserve: rnd() * 0.6,
      willing: Math.floor(rnd() * (shores + 1)), cost: rnd() * 0.02,
      berthCost: rnd() * 0.015, remoteCost: rnd() * 0.006,
      noticeCost: rnd() * 0.04, answerCost: rnd() * 0.02,
      term: Math.floor(rnd() * 30), noticeLead: Math.floor(rnd() * 15),
      retryGap: 1 + Math.floor(rnd() * 15), resignBelow: rnd(),
      canRefuse: rnd() > 0.2, serviceLease: 1 + Math.floor(rnd() * 5),
      noticeMinLag: nmin, noticeMaxLag: nmax,
      returnMinLag: rmin, returnMaxLag: rmax,
      reviseAfter: Math.floor(rnd() * 8), maxRevisions: Math.floor(rnd() * 4),
      reclaimAfter: Math.floor(rnd() * 10), maxHandoffs: pickOne([0, 0, 0, 1, 2])
    };
    M.MODES.forEach(function (mode) {
      const w = M.runWorld(mode, cfg, false);
      runs++;
      worst = Math.max(worst, Math.abs(w.budgetError));
      assertConservation(w);
    });
  }
  assert.strictEqual(runs, configurations * M.MODES.length);
  assert.ok(worst < 1e-8);
});

check('page is self-contained and names the offered reading and carrier controls', function () {
  const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
  assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'));
  assert.ok(html.includes('<script src="model.js"></script>'));
  assert.ok(html.includes('window.ReturnModel'));
  assert.ok(html.includes('Z_ACCEPTANCE_AS_RELEASE'));
  assert.ok(html.includes('No transfer settles before a yes returns.'));
  assert.ok(html.includes('send event as settlement before any yes returns'));
  assert.ok(html.includes('Orphaned returns at/below reclaim watermark'));
  assert.ok(html.includes('Below ceiling tails are 0.2909 / 0.3559 / 0.3762 / 0.3643 / 0.3669'));
  assert.ok(html.includes('hash01'));
  assert.ok(!html.includes('A yes must return to the same word.'));
  assert.ok(!html.includes('Its previously disclosed bias'));
  assert.ok(!html.includes('Late returns after reclaim'));
  ['noticeMinLag', 'noticeMaxLag', 'returnMinLag', 'returnMaxLag',
    'reviseAfter', 'maxRevisions', 'reclaimAfter', 'answerCost'].forEach(function (id) {
    assert.ok(html.includes('id="' + id + '"'), id);
  });
  assert.ok(!html.includes('<script src="http'));
});

console.log('bench/return: ' + passed + ' checks passed' +
  (ROBUST ? ' (robust, including long)' : (LONG ? ' (long)' : '')) + '.');
