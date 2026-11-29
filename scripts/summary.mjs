// The morning's numbers as a small table for the workflow run's summary page.
//   node scripts/summary.mjs >> "$GITHUB_STEP_SUMMARY"
import { readFileSync } from 'node:fs';

const d = JSON.parse(readFileSync('assets/year.json', 'utf8'));
const fmt = (n) => n.toLocaleString('en-US');
const days = (n) => `${fmt(n)} day${n === 1 ? '' : 's'}`;
const rows = [
  ['Followers', fmt(d.followers)], ['Contributions', fmt(d.total)], ['Active days', fmt(d.active)],
  ['Longest streak', days(d.longest)], ['Current streak', days(d.current)],
  ['Public repos', fmt(d.publicRepos)], ['Stars', fmt(d.stars)],
];
const lines = [`### A year on GitHub, ${d.updated}`, '', '| | |', '|---|---|', ...rows.map(([k, v]) => `| ${k} | ${v} |`), '',
  `Busiest day: ${d.busiest.date} with ${fmt(d.busiest.count)}.`];
console.log(lines.join('\n'));
