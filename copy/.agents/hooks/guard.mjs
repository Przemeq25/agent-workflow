#!/usr/bin/env node
// Generic PreToolUse guard of @przemeq25/agent-workflow (managed file, do not edit).
// Speaks the Claude Code hook protocol: JSON on stdin, exit code 2 blocks the call.
// stderr is shown to the agent as the reason.
//
// Always (settings.json):  common prohibitions for every role.
// --role no-commit:         also no commit/push/merge/branch switch and no gh (autopilot, implementer).
// --role qa:                like no-commit, and edits only test files.
// --role read-only:         only safe read commands, no edits (code-reviewer).
// --role prd:               like no-commit, and edits only the product documents.
// --role prd-tech:          like no-commit, and edits only the technical documents.
//
// Project-specific parts live in the "guard" section of .agents/workflow.json (protected):
//   defaultBranch            protected branch name, default "main" (master is always protected)
//   testFiles                regex of files qa may edit
//   docRoles.prd / prd-tech  regex of files each document role may edit
//   forbiddenCommands        [[regex, reason], ...] blocked for every role (deploy CLIs, shared-DB migrations)

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const configPath = join(projectDir, ".agents", "workflow.json");
let config = {};
if (existsSync(configPath)) {
	try {
		config = JSON.parse(readFileSync(configPath, "utf8")).guard ?? {};
	} catch {
		process.stderr.write(`Blocked: ${configPath} is not valid JSON.\n`);
		process.exit(2);
	}
}
const defaultBranch = String(config.defaultBranch ?? "main");
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const roleIdx = process.argv.indexOf("--role");
const role = roleIdx > -1 ? process.argv[roleIdx + 1] : "base";

let input;
try {
	input = JSON.parse(readFileSync(0, "utf8"));
} catch {
	process.exit(0);
}
const tool = input.tool_name ?? "";
const args = input.tool_input ?? {};

const block = (reason) => {
	process.stderr.write(
		`Blocked by .agents/hooks/guard.mjs (${role}): ${reason}\n`,
	);
	process.exit(2);
};

// Critical commands are not blocked: the user is asked to confirm each one (publishing, production deploys, OTA
// updates, pushing images, applying or resetting migrations), plus the project's own `guard.askCommands`.
const ASK = [
	[/\b(npm|pnpm)\s+publish\b|\byarn\s+npm\s+publish\b/, "publishes a package"],
	[/\bvercel\b[^\n]*--prod\b/, "deploys to production"],
	[
		/\beas\s+(submit|update)\b|\bexpo\s+publish\b/,
		"publishes the mobile app or an OTA update to users",
	],
	[
		/\bprisma\s+(migrate\s+(deploy|reset)|db\s+push)\b|--accept-data-loss\b/,
		"applies or resets database migrations",
	],
	[/\bdocker\s+push\b/, "pushes an image"],
	...(config.askCommands ?? []).map(([re, reason]) => [new RegExp(re), reason]),
];
let askReason;
const ask = () => {
	if (!askReason) process.exit(0);
	process.stdout.write(
		JSON.stringify({
			hookSpecificOutput: {
				hookEventName: "PreToolUse",
				permissionDecision: "ask",
				permissionDecisionReason: `Critical command: it ${askReason}. Run it only if you asked for it.`,
			},
		}),
	);
	process.exit(0);
};

// Files no agent changes: managed workflow files, configuration, tool adapters, rules files, secrets.
const PROTECTED = [
	/(^|\/)\.agents\/(agents|commands|hooks|templates|docs)\//,
	/(^|\/)\.agents\/skills\/team-[^/]+\//,
	/(^|\/)\.agents\/(workflow(\.local)?|\.managed|\.generated)\.json$/,
	/(^|\/)\.claude\/(agents\/|commands\/|hooks\/|settings(\.local)?\.json$)/,
	/(^|\/)\.claude\/skills\/team-[^/]+\//,
	/(^|\/)\.(codex|opencode|kilo)\/(agents|commands)\//,
	/(^|\/)(AGENTS|CLAUDE)\.md$/,
	/(^|\/)\.env(\..+)?$/,
];
const isProtected = (p) =>
	PROTECTED.some((re) => re.test(p)) && !/\.env\.example$/.test(p);

// Document roles: allowed edit paths (defaults match the workflow layout).
const DOC_ROLES = {
	prd: new RegExp(
		config.docRoles?.prd ??
			"(^|/)context/foundation/(prd|roadmap|prd-notes)\\.md$|(^|/)openspec/specs/[^/]+\\.md$",
	),
	"prd-tech": new RegExp(
		config.docRoles?.["prd-tech"] ??
			"(^|/)context/foundation/tech-notes\\.md$|(^|/)\\.agents/skills/[a-z-]+-rules/",
	),
};
const TEST_FILES = new RegExp(
	config.testFiles ??
		"(\\.(test|spec)\\.[cm]?[jt]sx?$|(^|/)tests?/|(^|/)__tests__/|/verify/)",
);

const EDIT_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit"];

if (EDIT_TOOLS.includes(tool)) {
	const path = String(args.file_path ?? args.notebook_path ?? "");
	if (isProtected(path)) block(`edit of a protected file ${path}`);
	if (role === "read-only") block("this role does not edit files");
	if (role === "qa" && !TEST_FILES.test(path))
		block(`qa edits only test files, not ${path}`);
	if (role in DOC_ROLES && !DOC_ROLES[role].test(path))
		block(`role ${role} edits only its own documents, not ${path}`);
	process.exit(0);
}

if (tool !== "Bash") process.exit(0);

const cmd = String(args.command ?? "");
const has = (re) => re.test(cmd);

// --- common prohibitions ---
const branches = [...new Set([defaultBranch, "main", "master"])]
	.map(escapeRe)
	.join("|");
const COMMON = [
	[/\bsudo\b/, "sudo"],
	[/\bch(mod|own)\b/, "changing file permissions"],
	// Only --force-with-lease is allowed (rewriting your own change branch after a rebase or squash); plain
	// --force, -f and a `+refspec` are blocked, and the protected-branch rule below still applies to all of them.
	[
		/\bgit\s+push\b[^\n]*(\s-f\b|--force(?!-with-lease)|\s\+\S)/,
		"force push (only --force-with-lease to the change branch is allowed)",
	],
	[
		/\bgit\s+push\b(\s+-u|\s+--set-upstream)*\s+--force-with-lease\S*\s*$/m,
		"force push without a named branch (use --force-with-lease origin <change branch>)",
	],
	[
		new RegExp(`\\bgit\\s+push\\b[^\\n]*(\\s|:|/|\\+)(${branches})\\b`),
		`push to a protected branch (${[...new Set([defaultBranch, "main", "master"])].join("/")})`,
	],
	[/\bgit\s+push\b\s*$/m, "push without a branch (name the change branch)"],
	[/\bgit\s+reset\s+--hard\b/, "git reset --hard"],
	[/\bgit\s+clean\s+-[a-z]*f/, "git clean -f"],
	[/\bgh\s+pr\s+merge\b/, "merging a PR (a human or the loop script merges)"],
	[
		/\bgh\s+(repo|secret|variable|auth|ssh-key|gpg-key)\b/,
		"changing repository settings or secrets",
	],
	[
		/\bgh\s+api\b[^\n]*(-X|--method)\s*(PUT|PATCH|DELETE)/i,
		"modifying gh api call",
	],
	[
		/\bgh\s+api\b[^\n]*(-X|--method)\s*POST/i,
		"modifying gh api call (use gh pr create / gh pr comment)",
	],
	[
		/\bgh\s+api\b(?![^\n]*(-X|--method)\s*GET)[^\n]*\s(-f|-F|--field|--raw-field|--input)\b/,
		"gh api with fields sends POST by default (use gh pr create / gh pr comment)",
	],
	[
		/\brm\s+-[a-z]*r[a-z]*f?\s+(\/|~|\$HOME)(\s|$)/,
		"recursive delete of a system directory",
	],
];
for (const [re, reason] of COMMON) if (has(re)) block(reason);
for (const [re, reason] of config.forbiddenCommands ?? [])
	if (has(new RegExp(re))) block(reason);

// writing protected files from bash (sed -i, >, tee, mv, cp, rm)
const writesProtected =
	/(\bsed\s+-i|>{1,2}|\btee\b|\bmv\b|\bcp\b|\brm\b|\bperl\s+-[a-z]*i)/.test(
		cmd,
	) &&
	/(\.agents\/(agents|commands|hooks|templates|docs|skills\/team-|workflow|\.managed|\.generated)|\.claude\/(agents|commands|hooks|settings)|\.(codex|opencode|kilo)\/(agents|commands)|(AGENTS|CLAUDE)\.md|(^|[\s'"/])\.env(?!\.example)\b)/.test(
		cmd,
	);
if (writesProtected)
	block(
		"writing protected files (.agents workflow files, tool adapters, AGENTS.md, CLAUDE.md, .env)",
	);

// --- roles ---
if (role === "no-commit" || role === "qa" || role in DOC_ROLES) {
	const NO_COMMIT = [
		[
			/\bgit\s+(commit|push|merge|rebase|cherry-pick|revert|tag)\b/,
			"commit/push/merge is done by the loop script or tech-lead",
		],
		[
			/\bgit\s+(checkout|switch|worktree|stash|branch\s+-[dDmM])\b/,
			"switching branch or worktree",
		],
		[/\bgh\b/, "gh"],
		[
			/\b(npm|pnpm|yarn|bun)\s+(install|i|add|uninstall|remove|rm)\b|\bnpx\s+(shadcn|create-)|\bpip\s+(install|uninstall)\b|\b(poetry|uv|cargo|go)\s+(add|remove|get)\b/,
			"changing dependencies (only when the design lists it; tech-lead does it)",
		],
	];
	for (const [re, reason] of NO_COMMIT) if (has(re)) block(reason);
}

if (role in DOC_ROLES) {
	// files are written only with Edit/Write (checked against the paths above)
	const stripped = cmd.replace(/\d?>&\d|\d?>\s*\/dev\/null/g, "");
	if (
		/(\bsed\s+-i|>{1,2}|\btee\b|\bmv\b|\bcp\b|\brm\b|\bperl\s+-[a-z]*i)/.test(
			stripped,
		)
	)
		block("writing through Bash; use Edit/Write on your own documents");
}

if (role === "read-only") {
	const SAFE =
		/^\s*(git\s+(diff|status|log|show|grep|blame|rev-parse|ls-files)\b|rg\b|grep\b|ls\b|cat\b|head\b|tail\b|wc\b|find\b[^\n]*$)/;
	const parts = cmd
		.split(/&&|\|\||;|\|/)
		.map((s) => s.trim())
		.filter(Boolean);
	if (parts.some((p) => !SAFE.test(p) || /\s-(exec|delete)\b/.test(p)))
		block(
			"the reviewer uses only read commands (git diff/log/show/status, rg, grep, ls, cat)",
		);
}

for (const [re, reason] of ASK)
	if (re.test(cmd)) {
		askReason = reason;
		break;
	}
ask();
