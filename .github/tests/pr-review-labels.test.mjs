import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// eslint-disable-next-line vitest/no-import-node-test -- Workflow tests run without installing project dependencies.
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const workflow = readFileSync(
	new URL("../workflows/pr-review-labels.yaml", import.meta.url),
	"utf8",
);
const script = workflow
	.split("          script: |\n")[1]
	.split("\n")
	.map((line) => line.slice(12))
	.join("\n");

const firstApproval = "2026-11-06T15:00:00.000Z";
const beforeDeadline = "2026-11-10T14:59:59.999Z";
const deadline = "2026-11-10T15:00:00.000Z";

async function createPullRequest(options = {}) {
	const labels = new Set();
	const comments = [];
	const files = options.files ?? [];
	const reviews = [];
	const pullRequest = {
		changed_files: files.length,
		created_at: "2026-11-04T15:00:00.000Z",
		draft: false,
		mergeable_state: "clean",
		head: { sha: "first-head" },
		labels: [],
		number: 42,
		requested_reviewers: [],
		state: "open",
		user: { login: options.teamAuthor ? "team-author" : "external-author" },
	};
	const github = {
		paginate: async (method, parameters) => method(parameters),
		request: async () => ({
			data: { pull_requests: [{ number: 41 }, { number: 42 }] },
		}),
		rest: {
			issues: {
				addLabels: async ({ labels: additions }) => {
					for (const label of additions) {
						labels.add(label);
					}
				},
				listComments: async () => comments,
				removeLabel: async ({ name }) => labels.delete(name),
			},
			pulls: {
				get: async ({ pull_number }) =>
					pull_number !== 42
						? { data: options.lower[pull_number] }
						: {
								data: {
									...pullRequest,
									labels: [...labels].map((name) => ({ name })),
								},
							},
				list: async () => [pullRequest],
				listFiles: async () => files,
				listReviews: async () => reviews,
			},
			repos: {
				getCollaboratorPermissionLevel: async ({ username }) => ({
					data: { permission: username.startsWith("team-") ? "write" : "none" },
				}),
			},
		},
	};
	const fixture = {
		comments,
		files,
		labels,
		pullRequest,
		review(username, state, submittedAt = firstApproval) {
			reviews.push({
				id: reviews.length + 1,
				state,
				submitted_at: submittedAt,
				user: { login: username },
			});
		},
		restart(updatedAt, username = "team-maintainer") {
			const comment = {
				body: "/merge-wait restart",
				id: comments.length + 1,
				updated_at: updatedAt,
				user: { login: username },
			};
			comments.push(comment);
			return comment;
		},
		async run(
			now,
			eventName = "schedule",
			action = "synchronize",
			artifact = "42",
		) {
			class Clock extends Date {
				constructor(value) {
					super(value ?? now);
				}
			}
			await runInNewContext(`(async () => {${script}\n})()`, {
				Date: Clock,
				context: {
					eventName,
					payload: {
						action,
						issue: { number: 42 },
						pull_request: { ...pullRequest, updated_at: now },
					},
					repo: { owner: "flint-fyi", repo: "flint" },
				},
				github,
				process: { env: { RUNNER_TEMP: "/tmp" } },
				require: () => ({ readFileSync: () => artifact }),
			});
		},
	};
	return fixture;
}

test("initial scope uses root maintenance and cross-package boundaries", async () => {
	const file = (filename, changes, status = "modified") => ({
		filename,
		changes,
		status,
	});
	const scenarios = [
		{
			name: "two Markdown files at 30 lines",
			files: [file("README.md", 10), file("docs/guide.md", 20)],
			scope: "small",
		},
		{
			name: "root maintenance has no line or file limit",
			files: [
				file("README.md", 31),
				file("pnpm-lock.yaml", 5000),
				file("pnpm-workspace.yaml", 10),
				file(".all-contributorsrc", 5),
				file("package.json", 10),
				file("tsconfig.json", 10),
			],
			scope: "small",
		},
		{
			name: "root executable configuration",
			files: [file("eslint.config.ts", 1)],
			scope: "standard",
		},
		{
			name: "root rename retains executable origin",
			files: [
				{ ...file("config.txt", 1, "renamed"), previous_filename: "config.js" },
			],
			scope: "standard",
		},
		{
			name: "three Markdown files",
			files: [
				file("README.md", 1),
				file("docs/one.md", 1),
				file("docs/two.md", 1),
			],
			scope: "standard",
		},
		{
			name: "added documentation",
			files: [file("docs/guide.md", 1, "added")],
			scope: "standard",
		},
		{
			name: "renamed documentation",
			files: [file("docs/guide.md", 1, "renamed")],
			scope: "standard",
		},
		{
			name: "executable MDX",
			files: [file("packages/site/src/content/docs/guide.mdx", 1)],
			scope: "standard",
		},
		{
			name: "tiny source change",
			files: [file("packages/core/src/index.ts", 1)],
			scope: "standard",
		},
		{
			name: "many files within one package",
			files: Array.from({ length: 10 }, (_, index) =>
				file(`packages/core/src/file-${index}.ts`, 200),
			),
			scope: "standard",
		},
		{
			name: "two tiny changes in two packages",
			files: [
				file("packages/core/src/index.ts", 1),
				file("packages/typescript/src/index.ts", 1),
			],
			scope: "substantial",
		},
		{
			name: "cross-package tests and configuration count",
			files: [
				file("packages/core/src/index.test.ts", 1),
				file("packages/typescript/package.json", 1),
			],
			scope: "substantial",
		},
		{
			name: "cross-package documentation takes precedence over small docs",
			files: [
				file("packages/core/README.md", 1),
				file("packages/typescript/README.md", 1),
			],
			scope: "substantial",
		},
		{
			name: "move between packages counts both paths",
			files: [
				{
					...file("packages/typescript/src/index.ts", 0, "renamed"),
					previous_filename: "packages/core/src/index.ts",
				},
			],
			scope: "substantial",
		},
		{
			name: "lockfile volume is not production scope",
			files: [
				file("pnpm-lock.yaml", 5000),
				file("packages/core/src/index.ts", 1),
			],
			scope: "standard",
		},
		{ name: "missing file metadata", files: [], scope: "standard" },
	];
	for (const { name, files, scope } of scenarios) {
		const fixture = await createPullRequest({ files });
		await fixture.run(
			fixture.pullRequest.created_at,
			"pull_request_target",
			"opened",
		);
		assert.deepEqual([...fixture.labels], [`scope: ${scope}`], name);
	}
});

test("incomplete file lists fall back to standard scope", async () => {
	const fixture = await createPullRequest({
		files: [{ filename: "README.md", changes: 1, status: "modified" }],
	});
	fixture.pullRequest.changed_files = 2;
	await fixture.run(firstApproval, "pull_request_target", "opened");
	assert.deepEqual([...fixture.labels], ["scope: standard"]);
});

test("scope overrides survive creation, pushes, reopenings, and sweeps without resetting time", async () => {
	const fixture = await createPullRequest({
		teamAuthor: true,
		files: [{ filename: "README.md", changes: 1, status: "modified" }],
	});
	fixture.labels.add("scope: substantial");
	fixture.review("team-first", "APPROVED");
	await fixture.run(firstApproval, "pull_request_target", "opened");
	assert.deepEqual([...fixture.labels], ["scope: substantial"]);
	fixture.labels.delete("scope: substantial");
	fixture.labels.add("scope: standard");
	await fixture.run(firstApproval, "pull_request_target", "labeled");
	assert.deepEqual([...fixture.labels], ["scope: standard", "ready to merge"]);
	fixture.pullRequest.head.sha = "later-head";
	for (const action of ["synchronize", "reopened"]) {
		await fixture.run(firstApproval, "pull_request_target", action);
		assert.deepEqual(
			[...fixture.labels],
			["scope: standard", "ready to merge"],
		);
	}
	await fixture.run(firstApproval);
	assert.deepEqual([...fixture.labels], ["scope: standard", "ready to merge"]);
});

test("conflicting scope labels use the longest wait and no label defaults to standard", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.review("team-first", "APPROVED");
	for (const name of [
		"scope: substantial",
		"scope: standard",
		"scope: small",
	]) {
		fixture.labels.add(name);
	}
	await fixture.run(firstApproval);
	assert.equal(fixture.labels.has("ready to merge"), false);
	for (const name of [
		"scope: substantial",
		"scope: standard",
		"scope: small",
	]) {
		fixture.labels.delete(name);
	}
	await fixture.run(firstApproval, "pull_request_target", "unlabeled");
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("external approval promotes at two business days, not over the weekend or a millisecond early", async () => {
	const fixture = await createPullRequest();
	fixture.review("team-first", "APPROVED");
	for (const now of ["2026-11-08T15:00:00.000Z", beforeDeadline]) {
		await fixture.run(now);
		assert.deepEqual([...fixture.labels], ["1 approval"]);
	}
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("a weekend approval reaches two business days on Tuesday at the same time", async () => {
	const fixture = await createPullRequest();
	fixture.review("team-first", "APPROVED", "2026-11-07T15:00:00.000Z");
	await fixture.run(beforeDeadline);
	assert.deepEqual([...fixture.labels], ["1 approval"]);
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("a second team approval or a team author satisfies review without the fallback", async () => {
	for (const teamAuthor of [false, true]) {
		const fixture = await createPullRequest({ teamAuthor });
		fixture.review("team-first", "APPROVED");
		if (!teamAuthor) {
			fixture.review("team-second", "APPROVED");
		}
		await fixture.run(firstApproval);
		assert.deepEqual([...fixture.labels], ["ready to merge"]);
	}
});

test("team authors and external reviewers cannot supply the required team review", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.review("external-reviewer", "APPROVED");
	fixture.review("team-author", "APPROVED");
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], []);
});

test("comments, pending reviews, and repeated approvals do not restart an uninterrupted approval", async () => {
	const fixture = await createPullRequest();
	fixture.review("team-first", "APPROVED");
	fixture.review("team-first", "COMMENTED", beforeDeadline);
	fixture.review("team-first", "PENDING", beforeDeadline);
	fixture.review("team-first", "APPROVED", beforeDeadline);
	await fixture.run(beforeDeadline);
	assert.deepEqual([...fixture.labels], ["1 approval"]);
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("a dismissal or change request invalidates the old fallback clock", async () => {
	for (const state of ["DISMISSED", "CHANGES_REQUESTED"]) {
		const fixture = await createPullRequest();
		fixture.review("team-first", "APPROVED");
		fixture.review("team-first", state, beforeDeadline);
		fixture.review("team-first", "APPROVED", deadline);
		await fixture.run(deadline);
		assert.deepEqual([...fixture.labels], ["1 approval"]);
		await fixture.run("2026-11-12T15:00:00.000Z");
		assert.deepEqual([...fixture.labels], ["ready to merge"]);
	}
});

test("an objection blocks readiness even after both clocks expire", async () => {
	const fixture = await createPullRequest();
	fixture.review("team-first", "APPROVED");
	fixture.review("team-second", "CHANGES_REQUESTED");
	fixture.pullRequest.mergeable_state = "blocked";
	await fixture.run(deadline);
	assert.deepEqual(
		[...fixture.labels],
		["1 approval", "status: waiting for author"],
	);
	fixture.pullRequest.requested_reviewers = [{ login: "team-second" }];
	await fixture.run(deadline, "pull_request_target", "review_requested");
	assert.deepEqual([...fixture.labels], ["1 approval"]);
	await fixture.run("2026-11-11T15:00:00.000Z");
	assert.deepEqual([...fixture.labels], ["1 approval"]);
	fixture.review("team-second", "APPROVED", "2026-11-11T16:00:00.000Z");
	fixture.pullRequest.mergeable_state = "clean";
	await fixture.run("2026-11-11T16:00:00.000Z");
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("the five-day significant-change gate is independent of the two-day approval fallback", async () => {
	const fixture = await createPullRequest();
	fixture.labels.add("scope: substantial");
	fixture.restart(firstApproval);
	fixture.review("team-first", "APPROVED");
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["scope: substantial", "1 approval"]);
	fixture.review("team-second", "APPROVED", deadline);
	await fixture.run("2026-11-13T14:59:59.999Z");
	assert.deepEqual([...fixture.labels], ["scope: substantial"]);
	await fixture.run("2026-11-13T15:00:00.000Z");
	assert.deepEqual(
		[...fixture.labels],
		["scope: substantial", "ready to merge"],
	);
});

test("ordinary pushes, review nits, and discussion comments do not restart the wait", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.review("team-first", "APPROVED");
	await fixture.run(firstApproval);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
	fixture.pullRequest.head.sha = "second-head";
	await fixture.run(firstApproval, "pull_request_target", "synchronize");
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
	fixture.comments.push({
		body: "Addressed the naming nit.",
		id: 10,
		updated_at: deadline,
		user: { login: "team-first" },
	});
	fixture.review("team-first", "COMMENTED", deadline);
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("the default wait starts at PR creation without requiring an opening event", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.review("team-first", "APPROVED", fixture.pullRequest.created_at);
	await fixture.run("2026-11-05T14:59:59.999Z");
	assert.deepEqual([...fixture.labels], []);
	await fixture.run("2026-11-05T15:00:00.000Z");
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("an explicit significant-rework command restarts the wait but later nits do not", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.review("team-first", "APPROVED");
	await fixture.run(firstApproval);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
	fixture.restart(firstApproval);
	await fixture.run(firstApproval, "issue_comment");
	assert.deepEqual([...fixture.labels], []);
	fixture.pullRequest.head.sha = "review-nits";
	await fixture.run(
		"2026-11-09T14:59:59.999Z",
		"pull_request_target",
		"synchronize",
	);
	assert.deepEqual([...fixture.labels], []);
	await fixture.run("2026-11-09T15:00:00.000Z");
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("small scope waives the significant-change wait but not review requirements", async () => {
	const fixture = await createPullRequest();
	const now = fixture.pullRequest.created_at;
	fixture.labels.add("scope: small");
	fixture.review("team-first", "APPROVED", now);
	await fixture.run(now);
	assert.deepEqual([...fixture.labels], ["scope: small", "1 approval"]);
	fixture.review("team-second", "APPROVED", now);
	await fixture.run(now);
	assert.deepEqual([...fixture.labels], ["scope: small", "ready to merge"]);
});

test("external contributors cannot restart the wait", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.restart(firstApproval, "external-author");
	fixture.review("team-first", "APPROVED");
	await fixture.run(firstApproval);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("scope persists across pushes and deleting a restart restores the creation-time clock", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.labels.add("scope: substantial");
	const command = fixture.restart(firstApproval);
	fixture.review("team-first", "APPROVED");
	fixture.pullRequest.head.sha = "major-change";
	await fixture.run(deadline, "pull_request_target", "synchronize");
	await fixture.run("2026-11-13T14:59:59.999Z");
	assert.deepEqual([...fixture.labels], ["scope: substantial"]);
	fixture.comments.splice(fixture.comments.indexOf(command), 1);
	await fixture.run("2026-11-13T14:59:59.999Z", "issue_comment", "deleted");
	assert.deepEqual(
		[...fixture.labels],
		["scope: substantial", "ready to merge"],
	);
});

test("the most recently edited authorized command controls the wait", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	const command = fixture.restart(firstApproval);
	fixture.restart(deadline);
	command.updated_at = "2026-11-11T15:00:00.000Z";
	fixture.review("team-first", "APPROVED");
	await fixture.run("2026-11-12T14:59:59.999Z", "issue_comment");
	assert.deepEqual([...fixture.labels], []);
	await fixture.run("2026-11-12T15:00:00.000Z", "issue_comment");
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});

test("GitHub merge state gates readiness while unrelated labels and closed PRs remain untouched", async () => {
	const fixture = await createPullRequest({ teamAuthor: true });
	fixture.labels.add("unrelated");
	fixture.review("team-first", "APPROVED");
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels].sort(), ["ready to merge", "unrelated"]);
	fixture.pullRequest.mergeable_state = "unknown";
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels].sort(), ["ready to merge", "unrelated"]);
	for (const state of ["draft", "blocked", "dirty", "unstable", "behind"]) {
		fixture.pullRequest.mergeable_state = state;
		await fixture.run(deadline);
		assert.deepEqual([...fixture.labels], ["unrelated"], state);
		fixture.pullRequest.mergeable_state = "clean";
		await fixture.run(deadline);
		assert.deepEqual([...fixture.labels].sort(), [
			"ready to merge",
			"unrelated",
		]);
	}
	fixture.pullRequest.mergeable_state = "draft";
	await fixture.run(deadline);
	fixture.pullRequest.state = "closed";
	fixture.labels.add("ready to merge");
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels].sort(), ["ready to merge", "unrelated"]);
});

test("review artifacts and manual sweeps use the same readiness policy", async () => {
	for (const eventName of ["workflow_run", "workflow_dispatch"]) {
		const fixture = await createPullRequest();
		fixture.review("team-first", "APPROVED");
		await fixture.run(deadline, eventName);
		assert.deepEqual([...fixture.labels], ["ready to merge"]);
	}
	const fixture = await createPullRequest();
	await assert.rejects(
		fixture.run(deadline, "workflow_run", "submitted", "42; evil"),
		/Invalid pull request number/,
	);
});

test("a stacked pull request is unmergeable while a lower pull request is", async () => {
	const lower = { 41: { draft: true, mergeable_state: "clean" } };
	const fixture = await createPullRequest({ lower, teamAuthor: true });
	fixture.pullRequest.stack = { number: 7, position: 2 };
	fixture.review("team-first", "APPROVED");
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], []);
	lower[41] = { draft: false, mergeable_state: "clean" };
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
	lower[41] = { draft: false, merged_at: deadline, mergeable_state: "blocked" };
	await fixture.run(deadline);
	assert.deepEqual([...fixture.labels], ["ready to merge"]);
});
