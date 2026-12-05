#!/usr/bin/env node
// Token and cost report per agent role from the local OpenCode (or Kilo CLI) database.
// Read-only. Usage:
//   node tools/token-report.mjs [--db <path>] [--days <n>] [--dir <project dir>] [--json]
// Defaults: the OpenCode database in ~/.local/share/opencode/opencode.db, the last 7 days, all projects.
// Needs Node 22.13+ (node:sqlite).
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 ? args[i + 1] : fallback;
};
const asJson = args.includes("--json");
const days = Number(opt("days", "7"));
const dir = opt("dir") ? resolve(opt("dir")) : undefined;
const candidates = [
	opt("db"),
	join(homedir(), ".local/share/opencode/opencode.db"),
	join(homedir(), ".local/share/kilo/kilo.db"),
	join(homedir(), ".local/share/kilo/opencode.db"),
].filter(Boolean);
const dbPath = candidates.find((p) => existsSync(p));
if (!dbPath) {
	console.error(
		`No database found. Pass --db <path>. Tried:\n  ${candidates.join("\n  ")}`,
	);
	process.exit(1);
}

let DatabaseSync;
try {
	({ DatabaseSync } = await import("node:sqlite"));
} catch {
	console.error("node:sqlite is missing: use Node 22.13 or newer.");
	process.exit(1);
}
const db = new DatabaseSync(dbPath, { readOnly: true });
const tables = new Set(
	db
		.prepare("select name from sqlite_master where type='table'")
		.all()
		.map((r) => r.name),
);
const sessionTable = tables.has("session_v2")
	? "session_v2"
	: tables.has("session")
		? "session"
		: undefined;
if (!sessionTable) {
	console.error(`${dbPath} has no session table: not an OpenCode database?`);
	process.exit(1);
}

const since = Date.now() - days * 86_400_000;
const sessions = db
	.prepare(
		`select id, parent_id, title, directory, agent, model, cost, tokens_input, tokens_output, tokens_reasoning,
		 tokens_cache_read, tokens_cache_write, time_created from ${sessionTable} where time_created >= ?`,
	)
	.all(since)
	.filter(
		(s) => !dir || s.directory === dir || s.directory?.startsWith(`${dir}/`),
	);

// Per-turn data: number of model calls and the largest prompt a session sent (its peak context).
const turnStats = new Map();
const addTurn = (sessionId, data) => {
	const t = data.tokens;
	if (!t) return;
	const prompt = (t.input ?? 0) + (t.cache?.read ?? 0) + (t.cache?.write ?? 0);
	const s = turnStats.get(sessionId) ?? { turns: 0, peak: 0, agent: undefined };
	s.turns += 1;
	s.peak = Math.max(s.peak, prompt);
	s.agent ??= data.agent ?? data.mode;
	turnStats.set(sessionId, s);
};
if (tables.has("session_message")) {
	for (const r of db
		.prepare(
			"select session_id, type, data from session_message where type = 'assistant'",
		)
		.all())
		addTurn(r.session_id, JSON.parse(r.data));
}
if (tables.has("message")) {
	for (const r of db.prepare("select session_id, data from message").all()) {
		const d = JSON.parse(r.data);
		if (d.role === "assistant") addTurn(r.session_id, d);
	}
}

const byId = new Map(sessions.map((s) => [s.id, s]));
const rootOf = (s) => {
	let cur = s;
	while (cur.parent_id && byId.has(cur.parent_id))
		cur = byId.get(cur.parent_id);
	return cur;
};
const agentOf = (s) => s.agent || turnStats.get(s.id)?.agent || "unknown";
const empty = () => ({
	sessions: 0,
	turns: 0,
	input: 0,
	cacheRead: 0,
	cacheWrite: 0,
	output: 0,
	cost: 0,
	peak: 0,
});
const add = (acc, s) => {
	const t = turnStats.get(s.id);
	acc.sessions += 1;
	acc.turns += t?.turns ?? 0;
	acc.input += s.tokens_input ?? 0;
	acc.cacheRead += s.tokens_cache_read ?? 0;
	acc.cacheWrite += s.tokens_cache_write ?? 0;
	acc.output += (s.tokens_output ?? 0) + (s.tokens_reasoning ?? 0);
	acc.cost += s.cost ?? 0;
	acc.peak = Math.max(acc.peak, t?.peak ?? 0);
	return acc;
};

const byAgent = new Map();
const byRoot = new Map();
for (const s of sessions) {
	add(
		byAgent.get(agentOf(s)) ?? byAgent.set(agentOf(s), empty()).get(agentOf(s)),
		s,
	);
	const root = rootOf(s);
	const key = root.id;
	if (!byRoot.has(key))
		byRoot.set(key, {
			title: root.title ?? key,
			agent: agentOf(root),
			...empty(),
		});
	add(byRoot.get(key), s);
}
const total = sessions.reduce(add, empty());

if (asJson) {
	console.log(
		JSON.stringify(
			{
				db: dbPath,
				days,
				total,
				byAgent: Object.fromEntries(byAgent),
				tasks: [...byRoot.values()],
			},
			null,
			2,
		),
	);
	process.exit(0);
}

const k = (n) =>
	n >= 1e6
		? `${(n / 1e6).toFixed(1)}M`
		: n >= 1e3
			? `${Math.round(n / 1e3)}k`
			: String(n);
const pct = (n) =>
	total.cost > 0 ? `${Math.round((100 * n) / total.cost)}%` : "-";
const table = (rows, head) => {
	const widths = head.map((h, i) =>
		Math.max(h.length, ...rows.map((r) => String(r[i]).length)),
	);
	const line = (r) =>
		r
			.map((c, i) =>
				String(c)
					.padStart(i === 0 ? 0 : widths[i])
					.padEnd(i === 0 ? widths[0] : 0),
			)
			.join("  ");
	console.log(line(head));
	for (const r of rows) console.log(line(r));
};
const row = (name, a) => [
	name,
	a.sessions,
	a.turns,
	k(a.input),
	k(a.cacheRead),
	k(a.cacheWrite),
	k(a.output),
	k(a.peak),
	`$${a.cost.toFixed(2)}`,
	pct(a.cost),
];
const head = [
	"",
	"sessions",
	"turns",
	"input",
	"cache read",
	"cache write",
	"output",
	"peak ctx",
	"cost",
	"share",
];

console.log(
	`${dbPath} · last ${days} days${dir ? ` · ${dir}` : ""} · ${sessions.length} sessions\n`,
);
console.log("By role (agent):");
table(
	[...byAgent].sort((a, b) => b[1].cost - a[1].cost).map(([n, a]) => row(n, a)),
	head,
);
console.log("\nMost expensive tasks (a root session with its subagents):");
table(
	[...byRoot.values()]
		.sort((a, b) => b.cost - a.cost)
		.slice(0, 10)
		.map((a) => row(`${a.title.slice(0, 40)} [${a.agent}]`, a)),
	head,
);
console.log("");
table([row("total", total)], head);
const cached =
	total.cacheRead /
	Math.max(1, total.input + total.cacheRead + total.cacheWrite);
console.log(
	`\nCache hit: ${Math.round(cached * 100)}% of prompt tokens. Low means every turn pays the full prompt again (check that your gateway and model support prompt caching).`,
);
