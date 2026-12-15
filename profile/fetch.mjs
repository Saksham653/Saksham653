// Reads the public GitHub numbers the cards show and saves them to data/github.json, plus ../assets/year.json, which the
// page at saksham653.github.io/year/ reads. Without a token it says so and leaves everything as it is.
//   GITHUB_TOKEN=... node fetch.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const here = (p) => new URL(p, import.meta.url);
const { username } = JSON.parse(readFileSync(here('config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN, so no new numbers were fetched.'); process.exit(0); }

const query = `{ user(login: "${username}") {
  followers { totalCount } pullRequests { totalCount } issues { totalCount }
  repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100) { totalCount nodes { stargazerCount isFork languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } } }
  contributionsCollection { totalCommitContributions contributionCalendar { totalContributions weeks { contributionDays { contributionCount date } } } } } }`;

// GitHub's API sometimes answers 502 or drops the connection: four tries, waiting 2, 4 and 8 s. A 4xx is final.
async function load() {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query }), headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' } });
      if (!res.ok) throw Object.assign(new Error(`GitHub answered ${res.status}`), { final: res.status < 500 && res.status !== 429 });
      const json = await res.json();
      if (json.errors) throw Object.assign(new Error(JSON.stringify(json.errors)), { final: true });
      return json.data.user;
    } catch (e) {
      if (e.final || attempt === 4) throw e;
      console.warn(`attempt ${attempt} failed (${e.message}); trying again in ${2 ** attempt} s`);
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
}

const user = await load(), repos = user.repositories.nodes, cal = user.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => [d.date, d.contributionCount]);
let run = [], longest = [];
for (const d of days) { run = d[1] ? [...run, d[0]] : []; if (run.length > longest.length) longest = run; }
const ended = days.at(-1)[1] ? days : days.slice(0, -1);   // today may still be empty without breaking a streak
let current = 0;
while (ended.at(-1 - current)?.[1]) current++;
const languages = {};
for (const r of repos) if (!r.isFork) for (const e of r.languages.edges) languages[e.node.name] = (languages[e.node.name] || 0) + e.size;
const busiest = days.reduce((a, b) => (b[1] > a[1] ? b : a));
const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);
const data = {
  updated: new Date().toISOString().slice(0, 10), commits: user.contributionsCollection.totalCommitContributions,
  pullRequests: user.pullRequests.totalCount, issues: user.issues.totalCount, stars, repos: user.repositories.totalCount,
  followers: user.followers.totalCount, total: cal.totalContributions, active: days.filter((d) => d[1]).length,
  longest: { days: longest.length, from: longest[0], to: longest.at(-1) }, current, busiest: { date: busiest[0], count: busiest[1] }, languages, days,
};
mkdirSync(here('data'), { recursive: true });
writeFileSync(here('data/github.json'), JSON.stringify(data));
writeFileSync(here('../assets/year.json'), JSON.stringify({
  login: username, updated: data.updated, followers: data.followers, publicRepos: data.repos, stars, total: data.total,
  active: data.active, longest: longest.length, current, busiest: data.busiest, days,
}));
console.log(`${data.total} contributions, ${data.active} active days, longest streak ${longest.length}`);
