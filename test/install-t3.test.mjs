import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = resolve(
	fileURLToPath(import.meta.url),
	"../../tools/install-t3.mjs",
);
const run = (...args) =>
	spawnSync("node", [SCRIPT, ...args], { encoding: "utf8" });
const read = (dir, rel) => readFileSync(join(dir, rel), "utf8");

test("install-t3: preview writes nothing", () => {
	const dir = mkdtempSync(join(tmpdir(), "aw-t3-"));
	const r = run(dir);
	assert.equal(r.status, 0, r.stderr);
	assert.match(r.stdout, /create {2}AGENTS\.md/);
	assert.equal(existsSync(join(dir, "AGENTS.md")), false);
});

test("install-t3: OpenCode files, guards, t3.json; no Claude or Kilo files", () => {
	const dir = mkdtempSync(join(tmpdir(), "aw-t3-"));
	writeFileSync(join(dir, "pnpm-lock.yaml"), "");
	const r = run(
		dir,
		"--apply",
		"--agent",
		"opencode",
		"--models",
		"high=kilo/opus,standard=kilo/sonnet",
	);
	assert.equal(r.status, 0, r.stderr);
	for (const rel of [
		"AGENTS.md",
		".agents/agents/tech-lead.md",
		".agents/commands/review.md",
		".agents/docs/t3.md",
		".agents/skills/team-clarify/SKILL.md",
		".opencode/agents/implementer.md",
		"openspec/changes/.gitkeep",
	])
		assert.ok(existsSync(join(dir, rel)), rel);
	for (const rel of [
		".claude",
		".kilo",
		"CLAUDE.md",
		".agents/hooks",
		"aktualizuj.mjs",
		"kilo.json",
	])
		assert.equal(existsSync(join(dir, rel)), false, rel);
	const cfg = JSON.parse(read(dir, ".agents/workflow.json"));
	assert.deepEqual(cfg.tools, ["opencode"]);
	assert.deepEqual(cfg.t3.models, {
		high: "kilo/opus",
		standard: "kilo/sonnet",
	});
	const { rules } = JSON.parse(read(dir, ".agents/t3-guards.json"));
	const has = (resource, effect) =>
		rules.some(
			(x) =>
				x.action === "shell" && x.resource === resource && x.effect === effect,
		);
	assert.ok(has("git push * main", "deny"));
	assert.ok(has("gh pr merge*", "deny"));
	assert.ok(has("*prisma migrate deploy*", "ask"));
	assert.ok(has("npm publish*", "ask"));
	const t3 = JSON.parse(read(dir, "t3.json"));
	assert.equal(t3.scripts[0].command, "pnpm install --frozen-lockfile");
	assert.equal(t3.scripts[0].runOnWorktreeCreate, true);
});

test("install-t3: rerun keeps project files, follows workflow.json, removes stale managed files", () => {
	const dir = mkdtempSync(join(tmpdir(), "aw-t3-"));
	assert.equal(run(dir, "--apply").status, 0);
	const cfg = JSON.parse(read(dir, ".agents/workflow.json"));
	cfg.guard = { ...cfg.guard, defaultBranch: "develop" };
	cfg.opencode = { ...cfg.opencode, bashAsk: ["fly deploy*"] };
	writeFileSync(join(dir, ".agents/workflow.json"), JSON.stringify(cfg));
	mkdirSync(join(dir, ".agents/skills/business-rules"), { recursive: true });
	writeFileSync(join(dir, ".agents/skills/business-rules/SKILL.md"), "mine");
	writeFileSync(join(dir, "t3.json"), '{"scripts":[]}');
	const manifest = JSON.parse(read(dir, ".agents/.t3-installed.json"));
	manifest.files.push(".agents/docs/old.md");
	writeFileSync(
		join(dir, ".agents/.t3-installed.json"),
		JSON.stringify(manifest),
	);
	writeFileSync(join(dir, ".agents/docs/old.md"), "stale");
	const r = run(dir, "--apply");
	assert.equal(r.status, 0, r.stderr);
	assert.equal(read(dir, ".agents/skills/business-rules/SKILL.md"), "mine");
	assert.equal(read(dir, "t3.json"), '{"scripts":[]}');
	assert.equal(existsSync(join(dir, ".agents/docs/old.md")), false);
	const { rules } = JSON.parse(read(dir, ".agents/t3-guards.json"));
	assert.ok(
		rules.some(
			(x) => x.resource === "git push * develop" && x.effect === "deny",
		),
	);
	assert.ok(
		rules.some((x) => x.resource === "fly deploy*" && x.effect === "ask"),
	);
	assert.equal(
		run(dir, "--apply").stdout.trim().split("\n")[0],
		"keep    t3.json  (exists; add a Setup action yourself if worktrees need dependencies)",
	);
});

test("install-t3: Kilo by default, models per tier in agent files, kilo.json keeps other keys", () => {
	const dir = mkdtempSync(join(tmpdir(), "aw-t3-"));
	writeFileSync(
		join(dir, "kilo.json"),
		JSON.stringify({
			instructions: ["docs/x.md"],
			permission: {
				edit: "allow",
				bash: { "make deploy*": "ask", "npm publish*": "allow" },
			},
		}),
	);
	const r = run(
		dir,
		"--apply",
		"--models",
		"high=kilo/opus,standard=kilo/sonnet",
	);
	assert.equal(r.status, 0, r.stderr);
	for (const rel of [
		".kilo/agents/tech-lead.md",
		".kilo/commands/review.md",
		".agents/t3-guards.json",
	])
		assert.ok(existsSync(join(dir, rel)), rel);
	for (const rel of [".opencode", ".claude", "CLAUDE.md"])
		assert.equal(existsSync(join(dir, rel)), false, rel);
	assert.deepEqual(JSON.parse(read(dir, ".agents/workflow.json")).tools, [
		"kilo",
	]);
	assert.match(read(dir, ".kilo/agents/tech-lead.md"), /^model: kilo\/opus$/m);
	assert.match(
		read(dir, ".kilo/agents/implementer.md"),
		/^model: kilo\/sonnet$/m,
	);
	assert.doesNotMatch(read(dir, ".kilo/agents/clerk.md"), /^model:/m);
	const kilo = JSON.parse(read(dir, "kilo.json"));
	assert.deepEqual(kilo.instructions, ["docs/x.md"]);
	assert.deepEqual(kilo.enabled_providers, ["kilo"]);
	assert.equal(kilo.permission.edit, "allow");
	const bash = kilo.permission.bash;
	assert.equal(Object.keys(bash)[0], "*");
	assert.equal(bash["make deploy*"], "ask");
	// Our rule wins over the project's own entry for the same pattern.
	assert.equal(bash["npm publish*"], "ask");
	assert.equal(bash["git push * main"], "deny");
	// A rerun keeps the saved tier models and changes nothing.
	assert.equal(run(dir, "--apply").stdout.split("\n")[0], "Nothing to change.");
});

test("install-better: bettercode.json gets Setup and the update action once; CLI subcommand works", () => {
	const dir = mkdtempSync(join(tmpdir(), "aw-better-"));
	writeFileSync(join(dir, "pnpm-lock.yaml"), "");
	const bin = resolve(
		fileURLToPath(import.meta.url),
		"../../bin/agent-workflow.mjs",
	);
	const r = spawnSync("node", [bin, "install-better", dir, "--apply"], {
		encoding: "utf8",
	});
	assert.equal(r.status, 0, r.stderr);
	assert.equal(existsSync(join(dir, "t3.json")), false);
	assert.ok(existsSync(join(dir, ".kilo/agents/tech-lead.md")));
	const names = (f) => JSON.parse(read(dir, f)).scripts.map((x) => x.name);
	assert.deepEqual(names("bettercode.json"), ["Setup", "Aktualizuj workflow"]);
	const update = JSON.parse(read(dir, "bettercode.json")).scripts[1];
	assert.match(
		update.command,
		/agent-workflow install-better \. --apply --agent kilo$/,
	);

	const other = mkdtempSync(join(tmpdir(), "aw-better-"));
	writeFileSync(
		join(other, "bettercode.json"),
		JSON.stringify({
			iconPath: "x.png",
			scripts: [{ name: "Dev", command: "pnpm dev" }],
		}),
	);
	assert.equal(run(other, "--apply", "--host", "better").status, 0);
	assert.equal(run(other, "--apply", "--host", "better").status, 0);
	const cfg = JSON.parse(read(other, "bettercode.json"));
	assert.equal(cfg.iconPath, "x.png");
	assert.deepEqual(
		cfg.scripts.map((x) => x.name),
		["Dev", "Aktualizuj workflow"],
	);
});
