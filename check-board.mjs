// Board validator for the token-radar entry: checks every gate rule the
// scorer will check on board.json, against the sealed snapshot.
// Usage: node check-board.mjs <board.json> <snapshot.json>
import { readFileSync } from 'node:fs';

const [boardPath, snapPath] = process.argv.slice(2);
if (!boardPath || !snapPath) {
  console.error('usage: node check-board.mjs <board.json> <snapshot.json>');
  process.exit(2);
}
const board = JSON.parse(readFileSync(boardPath, 'utf8'));
const snap = JSON.parse(readFileSync(snapPath, 'utf8'));
const rows = board.rows ?? board;
const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures.push(msg);
};

const known = new Set(snap.protocols.map((p) => p.slug));
check(Array.isArray(rows), `rows is an array (${rows.length} rows)`);
check(rows.length >= 100 && rows.length <= 4000, `row count ${rows.length} in 100..4000`);
check(new Set(rows.map((r) => r.slug)).size === rows.length, 'slugs unique');
check(rows.every((r) => known.has(r.slug)), 'every slug is in the snapshot');
const missing = snap.watchlist.filter((s) => !rows.some((r) => r.slug === s));
check(missing.length === 0, `watchlist coverage ${snap.watchlist.length - missing.length}/${snap.watchlist.length}` + (missing.length ? ` (missing ${missing.join(', ')})` : ''));
const ranks = rows.map((r) => r.rank).sort((a, b) => a - b);
check(ranks.every((r, i) => r === i + 1), 'ranks exactly 1..N');
const sorted = [...rows].sort((a, b) => a.rank - b.rank);
check(sorted.every((r, i) => i === 0 || r.implied_value_usd <= sorted[i - 1].implied_value_usd), 'implied value non-increasing with rank');
check(new Set(rows.map((r) => r.implied_value_usd)).size > 1, 'implied values not all equal');
check(rows.every((r) => Number.isSafeInteger(r.implied_value_usd) && r.implied_value_usd > 0), 'implied values positive whole dollars');
check(rows.every((r) => typeof r.name === 'string' && r.name.length > 0), 'names non-empty');
const badSteps = rows.filter((r) => !Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12 || r.farm_steps.some((s) => typeof s !== 'string' || s.trim().length < 20 || s.trim().length > 600));
check(badSteps.length === 0, `farm steps 3..12 x 20..600 chars on all rows` + (badSteps.length ? ` (${badSteps.slice(0, 3).map((r) => r.slug).join(', ')})` : ''));
const preOnly = rows.every((r) => {
  const p = snap.protocols.find((x) => x.slug === r.slug);
  return p && p.gecko_id === null && p.symbol === null && p.mcap_usd === null;
});
check(preOnly, 'board rows are pre-token only (no gecko_id, symbol or mcap)');
console.log(failures.length === 0 ? `\nALL ${rows.length} ROWS VALID` : `\n${failures.length} FAILURES`);
process.exit(failures.length === 0 ? 0 : 1);
