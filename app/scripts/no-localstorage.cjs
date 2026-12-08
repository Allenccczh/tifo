// Preload (via NODE_OPTIONS=--require=...) for miniprogram-ci.
// Node 22+ exposes `globalThis.localStorage` (Web Storage) whose API isn't
// compatible with what miniprogram-ci's debug.js expects, causing
// `TypeError: r.getItem is not a function` inside forked workers. Delete it
// before the lib is loaded so its `global.localStorage?.getItem` short-circuits.
try { delete globalThis.localStorage } catch { /* ignore */ }
