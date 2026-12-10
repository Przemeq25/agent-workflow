#!/usr/bin/env node
// Installs the agent workflow into a project opened in T3 Code (the fork Przemeq25/agent-orchestrator-) or, with
// `--host better`, in Better Code (whoyoux/better-code, a T3 Code fork that reads `bettercode.json`):
// only the files the agent T3 drives uses (Kilo CLI over ACP by default, or OpenCode), plus
// `.agents/t3-guards.json`, the command rules the fork enforces in every permission mode, and a `t3.json` Setup
// action when the project has none. For Kilo it also keeps `kilo.json`: only the Kilo provider, and the command
// rules for Kilo's built-in modes.
//
//   node tools/install-t3.mjs <project dir>                       preview (nothing is written)
//   node tools/install-t3.mjs <project dir> --apply               install or update
//   ... --agent opencode                                          T3 drives OpenCode instead of Kilo
//   ... --host better                                             Better Code: bettercode.json, plus an
//                                                                 "Aktualizuj workflow" action that reruns this
//   ... --models high=kilo/anthropic/claude-opus-4.8,standard=kilo/anthropic/claude-sonnet-4.8,low=…
//
// Managed files (roles, commands, docs, templates, team-* skills, agent adapters, AGENTS.md) are overwritten;
// a managed file removed upstream is deleted. Project files (`.agents/workflow.json`, project skills, openspec/,
// t3.json) are only created when missing. The guard file is regenerated from `.agents/workflow.json` each run.
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
	ALWAYS_ASK,
	ALWAYS_DENY,
	loadConfig,
	protectedPushDeny,
} from "../lib/sync.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(REPO, "copy");
const args = process.argv.slice(2);
const opt = (name) => {
	const i = args.indexOf(name);
	return i >= 0 ? args[i + 1] : undefined;
};
const APPLY = args.includes("--apply");
const AGENT = opt("--agent") ?? "kilo";
const HOST = opt("--host") ?? "t3";
const target = args.find(
	(a, i) =>
		!a.startsWith("--") &&
		!["--models", "--agent", "--host"].includes(args[i - 1]),
);
if (
	!target ||
	!["kilo", "opencode"].includes(AGENT) ||
	!["t3", "better"].includes(HOST)
) {
	console.error(
		"Usage: node tools/install-t3.mjs <project dir> [--apply] [--agent kilo|opencode] [--host t3|better] [--models high=…,standard=…,low=…]",
	);
	process.exit(2);
}
const DST = resolve(target);
if (!existsSync(DST) || !statSync(DST).isDirectory()) {
	console.error(`Not a directory: ${DST}`);
	process.exit(2);
}
if (!existsSync(join(SOURCE, ".agents"))) {
	console.error(
		`Missing ${SOURCE}: run "npm run build:copy" in the agent-workflow repository first.`,
	);
	process.exit(2);
}

// What T3 with the chosen agent reads. Not copied: .claude/, the other agent's adapters, CLAUDE.md, the Claude
// Code guard hook, the Polish copy instructions and their updater.
const MANAGED = [
	"AGENTS.md",
	".agents/agents/",
	".agents/commands/",
	".agents/docs/",
	".agents/templates/",
	".agents/skills/team-",
	`.${AGENT}/agents/`,
	`.${AGENT}/commands/`,
];
const ONCE = [".agents/workflow.json", ".agents/skills/", "openspec/"];
const MANIFEST = ".agents/.t3-installed.json";
const GUARDS = ".agents/t3-guards.json";

const posix = (p) => p.split(sep).join("/");
const isManaged = (p) => MANAGED.some((m) => p === m || p.startsWith(m));
const isOnce = (p) => ONCE.some((m) => p === m || p.startsWith(m));

function walk(dir, base = dir, out = []) {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, e.name);
		if (e.isDirectory()) walk(full, base, out);
		else if (e.isFile()) out.push(posix(relative(base, full)));
	}
	return out;
}

const actions = [];
const write = (rel, content, why) => {
	const file = join(DST, rel);
	const old = existsSync(file) ? readFileSync(file, "utf8") : undefined;
	if (old === content) return;
	actions.push(
		`${old === undefined ? "create" : "update"}  ${rel}${why ? `  (${why})` : ""}`,
	);
	if (APPLY) {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, content);
	}
};

// Models per tier (t3.models in workflow.json): --models wins over the project's saved entry.
const cfgFile = join(DST, ".agents/workflow.json");
const savedCfg = existsSync(cfgFile)
	? JSON.parse(readFileSync(cfgFile, "utf8"))
	: undefined;
const models = opt("--models");
const tiers = models
	? Object.fromEntries(
			models.split(",").map((pair) => {
				const [tier, model] = pair.split("=");
				if (!["high", "standard", "low"].includes(tier) || !model) {
					console.error(
						`Bad --models entry "${pair}": use high=…,standard=…,low=…`,
					);
					process.exit(2);
				}
				return [tier, model];
			}),
		)
	: {};
const tierModels = { ...savedCfg?.t3?.models, ...tiers };

// Kilo takes each agent's and command's model from its own file; the tier is in the .agents/ source.
const KILO_ADAPTER = /^\.kilo\/(agents|commands)\/([^/]+)\.md$/;
function withTierModel(rel, content) {
	const m = AGENT === "kilo" && rel.match(KILO_ADAPTER);
	if (!m || /^model:/m.test(content)) return content;
	const src = join(SOURCE, ".agents", m[1], `${m[2]}.md`);
	const tier = existsSync(src)
		? readFileSync(src, "utf8").match(/^tier:\s*(\S+)/m)?.[1]
		: undefined;
	const model = tierModels[tier];
	if (!model) return content;
	return content.replace(
		/^(---\r?\n[\s\S]*?)(\r?\n---)/,
		`$1\nmodel: ${model}$2`,
	);
}

// 1. Managed and project files from copy/.
const installed = [];
for (const rel of walk(SOURCE)) {
	const content = readFileSync(join(SOURCE, rel), "utf8");
	if (isManaged(rel)) {
		installed.push(rel);
		write(rel, withTierModel(rel, content));
	} else if (isOnce(rel) && !existsSync(join(DST, rel))) {
		if (rel === ".agents/workflow.json") {
			// T3 drives one agent: generate only its adapters.
			const cfg = JSON.parse(content);
			const next = { ...cfg, tools: [AGENT] };
			if (models) next.t3 = { ...cfg.t3, models: tiers };
			write(rel, `${JSON.stringify(next, null, "\t")}\n`, "new project config");
		} else write(rel, content);
	}
}

// 2. Managed files removed upstream since the last install.
const manifestPath = join(DST, MANIFEST);
const previous = existsSync(manifestPath)
	? (JSON.parse(readFileSync(manifestPath, "utf8")).files ?? [])
	: [];
for (const rel of previous)
	if (!installed.includes(rel) && existsSync(join(DST, rel))) {
		actions.push(`delete  ${rel}  (removed upstream)`);
		if (APPLY) rmSync(join(DST, rel));
	}
write(
	MANIFEST,
	`${JSON.stringify({ source: "agent-workflow", files: installed.sort() }, null, "\t")}\n`,
);

// 3. Models per tier kept for the next run and for delegate_task.
if (models && savedCfg)
	write(
		".agents/workflow.json",
		`${JSON.stringify({ ...savedCfg, t3: { ...savedCfg.t3, models: tierModels } }, null, "\t")}\n`,
		"t3.models",
	);

// 4. Command rules the fork adds to every session of this project (same patterns as the OpenCode adapters).
const configRoot = APPLY || existsSync(cfgFile) ? DST : SOURCE;
const cfg = loadConfig(configRoot, { tools: [] });
const denyList = [
	...ALWAYS_DENY,
	...protectedPushDeny(cfg),
	...(cfg[AGENT]?.bashDeny ?? cfg.opencode?.bashDeny ?? []),
];
const askList = [
	...ALWAYS_ASK,
	...(cfg[AGENT]?.bashAsk ?? cfg.opencode?.bashAsk ?? []),
];
const rule = (resource, effect) => ({ action: "shell", resource, effect });
const guards = {
	$comment:
		"Generated by agent-workflow tools/install-t3.mjs from .agents/workflow.json (guard.defaultBranch, <agent>.bashDeny, <agent>.bashAsk). Do not edit: rerun the installer.",
	rules: [
		...denyList.map((r) => rule(r, "deny")),
		...askList.map((r) => rule(r, "ask")),
	],
};
write(GUARDS, `${JSON.stringify(guards, null, "\t")}\n`);

// 4b. Kilo: only the Kilo provider (every model through Kilo Gateway), and the same command rules for Kilo's
// built-in modes (code, ask, debug, …), which carry none of their own. Other kilo.json keys are kept.
if (AGENT === "kilo") {
	const file = join(DST, "kilo.json");
	const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
	const bash = { "*": "allow" };
	for (const [k, v] of Object.entries(old.permission?.bash ?? {}))
		if (!denyList.includes(k) && !askList.includes(k)) bash[k] = v;
	for (const r of denyList) bash[r] = "deny";
	for (const r of askList) bash[r] = "ask";
	const next = {
		$schema: "https://app.kilo.ai/config.json",
		...old,
		enabled_providers: old.enabled_providers ?? ["kilo"],
		permission: { ...old.permission, bash },
	};
	write("kilo.json", `${JSON.stringify(next, null, "\t")}\n`);
}

// 5. Project actions (t3.json / bettercode.json): a Setup action that installs dependencies in each new
// worktree when the file is new; in Better Code also the "Aktualizuj workflow" button.
const PROJECT_FILE = HOST === "better" ? "bettercode.json" : "t3.json";
const UPDATE_ACTION = {
	name: "Aktualizuj workflow",
	command: `npx -y --package=github:Przemeq25/agent-workflow agent-workflow install-better . --apply --agent ${AGENT}`,
	icon: "configure",
};
const lockfiles = [
	["pnpm-lock.yaml", "pnpm install --frozen-lockfile"],
	["bun.lock", "bun install --frozen-lockfile"],
	["bun.lockb", "bun install --frozen-lockfile"],
	["yarn.lock", "yarn install --immutable"],
	["package-lock.json", "npm ci"],
];
const projectFile = join(DST, PROJECT_FILE);
if (!existsSync(projectFile)) {
	const found = lockfiles.find(([file]) => existsSync(join(DST, file)));
	const scripts = [
		...(found
			? [
					{
						name: "Setup",
						command: found[1],
						icon: "configure",
						runOnWorktreeCreate: true,
						async: false,
					},
				]
			: []),
		...(HOST === "better" ? [UPDATE_ACTION] : []),
	];
	if (scripts.length)
		write(
			PROJECT_FILE,
			`${JSON.stringify(
				{
					$schema:
						HOST === "better"
							? "https://raw.githubusercontent.com/whoyoux/better-code/main/schema/bettercode.json"
							: "https://t3.codes/schema/t3.json",
					scripts,
				},
				null,
				"\t",
			)}\n`,
			scripts.map((x) => x.name).join(", "),
		);
} else {
	const current = JSON.parse(readFileSync(projectFile, "utf8"));
	const scripts = current.scripts ?? [];
	if (HOST === "better" && !scripts.some((x) => x.name === UPDATE_ACTION.name))
		write(
			PROJECT_FILE,
			`${JSON.stringify({ ...current, scripts: [...scripts, UPDATE_ACTION] }, null, "\t")}\n`,
			UPDATE_ACTION.name,
		);
	actions.push(
		`keep    ${PROJECT_FILE}  (exists; add a Setup action yourself if worktrees need dependencies)`,
	);
}

console.log(actions.length ? actions.join("\n") : "Nothing to change.");
console.log(
	!APPLY
		? "\nPreview only. Run again with --apply to write."
		: AGENT === "kilo"
			? `\nInstalled into ${DST}. Commit AGENTS.md, .agents/, .kilo/, kilo.json, openspec/ and ${PROJECT_FILE}. Then in ${HOST === "better" ? "Better Code" : "T3 Code"}: Settings → Providers → Kilo → Environment: KILO_API_KEY, KILO_TELEMETRY_LEVEL=off, KILO_DISABLE_SESSION_INGEST=1, KILO_DISABLE_SHARE=1, KILO_DISABLE_MODELS_FETCH=1. Pick the tech-lead (or pm) mode in the thread's model options${HOST === "better" ? " and the Supervised permission mode (Full access approves Kilo's questions by itself)" : ""}; run /prd if the five project skills are missing.`
			: `\nInstalled into ${DST}. Commit AGENTS.md, .agents/, .opencode/, openspec/ and t3.json. Then in T3 Code: Settings → Providers, enable only OpenCode for this project; run /prd if the five project skills are missing.`,
);
