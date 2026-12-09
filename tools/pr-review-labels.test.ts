import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { describe, expect, test } from "vitest";

const workflow = readFileSync(
	new URL("../.github/workflows/pr-review-labels.yaml", import.meta.url),
	"utf8",
);
const script = (workflow.split("          script: |\n", 2)[1] ?? "")
	.split("\n")
	.map((line) => line.slice(12))
	.join("\n");

const firstApproval = "2026-11-06T15:00:00.000Z";
const beforeDeadline = "2026-11-10T14:59:59.999Z";
const deadline = "2026-11-10T15:00:00.000Z";

interface TestComment {
	body: string;
	id: number;
	updated_at: string;
	user: { login: string };
}

interface TestFile {
	changes: number;
	filename: string;
	previous_filename?: string;
	status: string;
}

interface TestOptions {
	files?: TestFile[];
	lower?: Record<number, Partial<TestPullRequest>>;
	teamAuthor?: boolean;
}

interface TestPullRequest {
	changed_files: number;
	created_at: string;
	draft: boolean;
	head: { sha: string };
	labels: { name: string }[];
	mergeable_state: string;
	merged_at?: string;
	number: number;
	requested_reviewers: { login: string }[];
	stack?: { number: number; position: number };
	state: string;
	user: { login: string };
}

function createPullRequest(options: TestOptions = {}) {
	const labels = new Set<string>();
	const comments: TestComment[] = [];
	const files = options.files ?? [];
	const reviews: Record<string, unknown>[] = [];
	const pullRequest: TestPullRequest = {
		changed_files: files.length,
		created_at: "2026-11-04T15:00:00.000Z",
		draft: false,
		head: { sha: "first-head" },
		labels: [],
		mergeable_state: "clean",
		number: 42,
		requested_reviewers: [],
		state: "open",
		user: { login: options.teamAuthor ? "team-author" : "external-author" },
	};
	const github = {
		paginate: (method: (parameters: unknown) => unknown, parameters: unknown) =>
			method(parameters),
		request: () =>
			Promise.resolve({
				data: { pull_requests: [{ number: 41 }, { number: 42 }] },
			}),
		rest: {
			issues: {
				addLabels: ({ labels: additions }: { labels: string[] }) => {
					for (const label of additions) {
						labels.add(label);
					}
				},
				listComments: () => comments,
				removeLabel: ({ name }: { name: string }) => labels.delete(name),
			},
			pulls: {
				get: ({ pull_number }: { pull_number: number }) =>
					pull_number === 42
						? {
								data: {
									...pullRequest,
									labels: [...labels].map((name) => ({ name })),
								},
							}
						: { data: options.lower?.[pull_number] },
				list: () => [pullRequest],
				listFiles: () => files,
				listReviews: () => reviews,
			},
			repos: {
				getCollaboratorPermissionLevel: ({
					username,
				}: {
					username: string;
				}) => ({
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
		restart(updatedAt: string, username = "team-maintainer") {
			const comment = {
				body: "/merge-wait restart",
				id: comments.length + 1,
				updated_at: updatedAt,
				user: { login: username },
			};
			comments.push(comment);
			return comment;
		},
		review(username: string, state: string, submittedAt = firstApproval) {
			reviews.push({
				id: reviews.length + 1,
				state,
				submitted_at: submittedAt,
				user: { login: username },
			});
		},
		async run(
			now: string,
			eventName = "schedule",
			action = "synchronize",
			artifact = "42",
		) {
			class Clock extends Date {
				constructor(value?: number | string) {
					super(value ?? now);
				}
			}
			await runInNewContext(`(async () => {${script}\n})()`, {
				context: {
					eventName,
					payload: {
						action,
						issue: { number: 42 },
						pull_request: { ...pullRequest, updated_at: now },
					},
					repo: { owner: "flint-fyi", repo: "flint" },
				},
				Date: Clock,
				github,
				process: { env: { RUNNER_TEMP: "/tmp" } },
				require: () => ({ readFileSync: () => artifact }),
			});
		},
	};
	return fixture;
}

describe("pull request review labels workflow", () => {
	// flint-disable-lines-begin performance/loopAwaits
	test("initial scope uses root maintenance and cross-package boundaries", async () => {
		const file = (filename: string, changes: number, status = "modified") => ({
			changes,
			filename,
			status,
		});
		const scenarios = [
			{
				files: [file("README.md", 10), file("docs/guide.md", 20)],
				name: "two Markdown files at 30 lines",
				scope: "small",
			},
			{
				files: [
					file("README.md", 31),
					file("pnpm-lock.yaml", 5000),
					file("pnpm-workspace.yaml", 10),
					file(".all-contributorsrc", 5),
					file("package.json", 10),
					file("tsconfig.json", 10),
				],
				name: "root maintenance has no line or file limit",
				scope: "small",
			},
			{
				files: [file("eslint.config.ts", 1)],
				name: "root executable configuration",
				scope: "standard",
			},
			{
				files: [
					{
						...file("config.txt", 1, "renamed"),
						previous_filename: "config.js",
					},
				],
				name: "root rename retains executable origin",
				scope: "standard",
			},
			{
				files: [
					file("README.md", 1),
					file("docs/one.md", 1),
					file("docs/two.md", 1),
				],
				name: "three Markdown files",
				scope: "standard",
			},
			{
				files: [file("docs/guide.md", 1, "added")],
				name: "added documentation",
				scope: "standard",
			},
			{
				files: [file("docs/guide.md", 1, "renamed")],
				name: "renamed documentation",
				scope: "standard",
			},
			{
				files: [file("packages/site/src/content/docs/guide.mdx", 1)],
				name: "executable MDX",
				scope: "standard",
			},
			{
				files: [file("packages/core/src/index.ts", 1)],
				name: "tiny source change",
				scope: "standard",
			},
			{
				files: Array.from({ length: 10 }, (_, index) =>
					file(`packages/core/src/file-${index}.ts`, 200),
				),
				name: "many files within one package",
				scope: "standard",
			},
			{
				files: [
					file("packages/core/src/index.ts", 1),
					file("packages/typescript/src/index.ts", 1),
				],
				name: "two tiny changes in two packages",
				scope: "substantial",
			},
			{
				files: [
					file("packages/core/src/index.test.ts", 1),
					file("packages/typescript/package.json", 1),
				],
				name: "cross-package tests and configuration count",
				scope: "substantial",
			},
			{
				files: [
					file("packages/core/README.md", 1),
					file("packages/typescript/README.md", 1),
				],
				name: "cross-package documentation takes precedence over small docs",
				scope: "substantial",
			},
			{
				files: [
					{
						...file("packages/typescript/src/index.ts", 0, "renamed"),
						previous_filename: "packages/core/src/index.ts",
					},
				],
				name: "move between packages counts both paths",
				scope: "substantial",
			},
			{
				files: [
					file("pnpm-lock.yaml", 5000),
					file("packages/core/src/index.ts", 1),
				],
				name: "lockfile volume is not production scope",
				scope: "standard",
			},
			{ files: [], name: "missing file metadata", scope: "standard" },
		];
		for (const { files, name, scope } of scenarios) {
			const fixture = createPullRequest({ files });
			await fixture.run(
				fixture.pullRequest.created_at,
				"pull_request_target",
				"opened",
			);
			expect({ labels: [...fixture.labels], name }).toEqual({
				labels: [`scope: ${scope}`],
				name,
			});
		}
	});

	test("incomplete file lists fall back to standard scope", async () => {
		const fixture = createPullRequest({
			files: [{ changes: 1, filename: "README.md", status: "modified" }],
		});
		fixture.pullRequest.changed_files = 2;
		await fixture.run(firstApproval, "pull_request_target", "opened");
		expect([...fixture.labels]).toEqual(["scope: standard"]);
	});

	test("scope overrides survive creation, pushes, reopenings, and sweeps without resetting time", async () => {
		const fixture = createPullRequest({
			files: [{ changes: 1, filename: "README.md", status: "modified" }],
			teamAuthor: true,
		});
		fixture.labels.add("scope: substantial");
		fixture.review("team-first", "APPROVED");
		await fixture.run(firstApproval, "pull_request_target", "opened");
		expect([...fixture.labels]).toEqual(["scope: substantial"]);
		fixture.labels.delete("scope: substantial");
		fixture.labels.add("scope: standard");
		await fixture.run(firstApproval, "pull_request_target", "labeled");
		expect([...fixture.labels]).toEqual(["scope: standard", "ready to merge"]);
		fixture.pullRequest.head.sha = "later-head";
		for (const action of ["synchronize", "reopened"]) {
			await fixture.run(firstApproval, "pull_request_target", action);
			expect([...fixture.labels]).toEqual([
				"scope: standard",
				"ready to merge",
			]);
		}
		await fixture.run(firstApproval);
		expect([...fixture.labels]).toEqual(["scope: standard", "ready to merge"]);
	});

	test("conflicting scope labels use the longest wait and no label defaults to standard", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.review("team-first", "APPROVED");
		for (const name of [
			"scope: substantial",
			"scope: standard",
			"scope: small",
		]) {
			fixture.labels.add(name);
		}
		await fixture.run(firstApproval);
		expect(fixture.labels.has("ready to merge")).toBe(false);
		for (const name of [
			"scope: substantial",
			"scope: standard",
			"scope: small",
		]) {
			fixture.labels.delete(name);
		}
		await fixture.run(firstApproval, "pull_request_target", "unlabeled");
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("external approval promotes at two business days, not over the weekend or a millisecond early", async () => {
		const fixture = createPullRequest();
		fixture.review("team-first", "APPROVED");
		for (const now of ["2026-11-08T15:00:00.000Z", beforeDeadline]) {
			await fixture.run(now);
			expect([...fixture.labels]).toEqual(["1 approval"]);
		}
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("a weekend approval reaches two business days on Tuesday at the same time", async () => {
		const fixture = createPullRequest();
		fixture.review("team-first", "APPROVED", "2026-11-07T15:00:00.000Z");
		await fixture.run(beforeDeadline);
		expect([...fixture.labels]).toEqual(["1 approval"]);
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("a second team approval or a team author satisfies review without the fallback", async () => {
		for (const teamAuthor of [false, true]) {
			const fixture = createPullRequest({ teamAuthor });
			fixture.review("team-first", "APPROVED");
			if (!teamAuthor) {
				fixture.review("team-second", "APPROVED");
			}
			await fixture.run(firstApproval);
			expect([...fixture.labels]).toEqual(["ready to merge"]);
		}
	});

	test("team authors and external reviewers cannot supply the required team review", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.review("external-reviewer", "APPROVED");
		fixture.review("team-author", "APPROVED");
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual([]);
	});

	test("comments, pending reviews, and repeated approvals do not restart an uninterrupted approval", async () => {
		const fixture = createPullRequest();
		fixture.review("team-first", "APPROVED");
		fixture.review("team-first", "COMMENTED", beforeDeadline);
		fixture.review("team-first", "PENDING", beforeDeadline);
		fixture.review("team-first", "APPROVED", beforeDeadline);
		await fixture.run(beforeDeadline);
		expect([...fixture.labels]).toEqual(["1 approval"]);
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("a dismissal or change request invalidates the old fallback clock", async () => {
		for (const state of ["DISMISSED", "CHANGES_REQUESTED"]) {
			const fixture = createPullRequest();
			fixture.review("team-first", "APPROVED");
			fixture.review("team-first", state, beforeDeadline);
			fixture.review("team-first", "APPROVED", deadline);
			await fixture.run(deadline);
			expect([...fixture.labels]).toEqual(["1 approval"]);
			await fixture.run("2026-11-12T15:00:00.000Z");
			expect([...fixture.labels]).toEqual(["ready to merge"]);
		}
	});

	test("an objection blocks readiness even after both clocks expire", async () => {
		const fixture = createPullRequest();
		fixture.review("team-first", "APPROVED");
		fixture.review("team-second", "CHANGES_REQUESTED");
		fixture.pullRequest.mergeable_state = "blocked";
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual([
			"1 approval",
			"status: waiting for author",
		]);
		fixture.pullRequest.requested_reviewers = [{ login: "team-second" }];
		await fixture.run(deadline, "pull_request_target", "review_requested");
		expect([...fixture.labels]).toEqual(["1 approval"]);
		await fixture.run("2026-11-11T15:00:00.000Z");
		expect([...fixture.labels]).toEqual(["1 approval"]);
		fixture.review("team-second", "APPROVED", "2026-11-11T16:00:00.000Z");
		fixture.pullRequest.mergeable_state = "clean";
		await fixture.run("2026-11-11T16:00:00.000Z");
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("the five-day significant-change gate is independent of the two-day approval fallback", async () => {
		const fixture = createPullRequest();
		fixture.labels.add("scope: substantial");
		fixture.restart(firstApproval);
		fixture.review("team-first", "APPROVED");
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["scope: substantial", "1 approval"]);
		fixture.review("team-second", "APPROVED", deadline);
		await fixture.run("2026-11-13T14:59:59.999Z");
		expect([...fixture.labels]).toEqual(["scope: substantial"]);
		await fixture.run("2026-11-13T15:00:00.000Z");
		expect([...fixture.labels]).toEqual([
			"scope: substantial",
			"ready to merge",
		]);
	});

	test("ordinary pushes, review nits, and discussion comments do not restart the wait", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.review("team-first", "APPROVED");
		await fixture.run(firstApproval);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
		fixture.pullRequest.head.sha = "second-head";
		await fixture.run(firstApproval, "pull_request_target", "synchronize");
		expect([...fixture.labels]).toEqual(["ready to merge"]);
		fixture.comments.push({
			body: "Addressed the naming nit.",
			id: 10,
			updated_at: deadline,
			user: { login: "team-first" },
		});
		fixture.review("team-first", "COMMENTED", deadline);
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("the default wait starts at PR creation without requiring an opening event", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.review("team-first", "APPROVED", fixture.pullRequest.created_at);
		await fixture.run("2026-11-05T14:59:59.999Z");
		expect([...fixture.labels]).toEqual([]);
		await fixture.run("2026-11-05T15:00:00.000Z");
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("an explicit significant-rework command restarts the wait but later nits do not", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.review("team-first", "APPROVED");
		await fixture.run(firstApproval);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
		fixture.restart(firstApproval);
		await fixture.run(firstApproval, "issue_comment");
		expect([...fixture.labels]).toEqual([]);
		fixture.pullRequest.head.sha = "review-nits";
		await fixture.run(
			"2026-11-09T14:59:59.999Z",
			"pull_request_target",
			"synchronize",
		);
		expect([...fixture.labels]).toEqual([]);
		await fixture.run("2026-11-09T15:00:00.000Z");
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("small scope waives the significant-change wait but not review requirements", async () => {
		const fixture = createPullRequest();
		const now = fixture.pullRequest.created_at;
		fixture.labels.add("scope: small");
		fixture.review("team-first", "APPROVED", now);
		await fixture.run(now);
		expect([...fixture.labels]).toEqual(["scope: small", "1 approval"]);
		fixture.review("team-second", "APPROVED", now);
		await fixture.run(now);
		expect([...fixture.labels]).toEqual(["scope: small", "ready to merge"]);
	});

	test("external contributors cannot restart the wait", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.restart(firstApproval, "external-author");
		fixture.review("team-first", "APPROVED");
		await fixture.run(firstApproval);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("scope persists across pushes and deleting a restart restores the creation-time clock", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.labels.add("scope: substantial");
		const command = fixture.restart(firstApproval);
		fixture.review("team-first", "APPROVED");
		fixture.pullRequest.head.sha = "major-change";
		await fixture.run(deadline, "pull_request_target", "synchronize");
		await fixture.run("2026-11-13T14:59:59.999Z");
		expect([...fixture.labels]).toEqual(["scope: substantial"]);
		fixture.comments.splice(fixture.comments.indexOf(command), 1);
		await fixture.run("2026-11-13T14:59:59.999Z", "issue_comment", "deleted");
		expect([...fixture.labels]).toEqual([
			"scope: substantial",
			"ready to merge",
		]);
	});

	test("the most recently edited authorized command controls the wait", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		const command = fixture.restart(firstApproval);
		fixture.restart(deadline);
		command.updated_at = "2026-11-11T15:00:00.000Z";
		fixture.review("team-first", "APPROVED");
		await fixture.run("2026-11-12T14:59:59.999Z", "issue_comment");
		expect([...fixture.labels]).toEqual([]);
		await fixture.run("2026-11-12T15:00:00.000Z", "issue_comment");
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});

	test("GitHub merge state gates readiness while unrelated labels and closed PRs remain untouched", async () => {
		const fixture = createPullRequest({ teamAuthor: true });
		fixture.labels.add("unrelated");
		fixture.review("team-first", "APPROVED");
		await fixture.run(deadline);
		expect([...fixture.labels].toSorted()).toEqual([
			"ready to merge",
			"unrelated",
		]);
		fixture.pullRequest.mergeable_state = "unknown";
		await fixture.run(deadline);
		expect([...fixture.labels].toSorted()).toEqual([
			"ready to merge",
			"unrelated",
		]);
		for (const state of ["draft", "blocked", "dirty", "unstable", "behind"]) {
			fixture.pullRequest.mergeable_state = state;
			await fixture.run(deadline);
			expect({ labels: [...fixture.labels], state }).toEqual({
				labels: ["unrelated"],
				state,
			});
			fixture.pullRequest.mergeable_state = "clean";
			await fixture.run(deadline);
			expect([...fixture.labels].toSorted()).toEqual([
				"ready to merge",
				"unrelated",
			]);
		}
		fixture.pullRequest.mergeable_state = "draft";
		await fixture.run(deadline);
		fixture.pullRequest.state = "closed";
		fixture.labels.add("ready to merge");
		await fixture.run(deadline);
		expect([...fixture.labels].toSorted()).toEqual([
			"ready to merge",
			"unrelated",
		]);
	});

	test("review artifacts and manual sweeps use the same readiness policy", async () => {
		for (const eventName of ["workflow_run", "workflow_dispatch"]) {
			const fixture = createPullRequest();
			fixture.review("team-first", "APPROVED");
			await fixture.run(deadline, eventName);
			expect([...fixture.labels]).toEqual(["ready to merge"]);
		}
		const fixture = createPullRequest();
		await expect(
			fixture.run(deadline, "workflow_run", "submitted", "42; evil"),
		).rejects.toThrow(/Invalid pull request number/);
	});

	test("a stacked pull request is unmergeable while a lower pull request is", async () => {
		const lower: Record<number, Partial<TestPullRequest>> = {
			41: { draft: true, mergeable_state: "clean" },
		};
		const fixture = createPullRequest({ lower, teamAuthor: true });
		fixture.pullRequest.stack = { number: 7, position: 2 };
		fixture.review("team-first", "APPROVED");
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual([]);
		lower[41] = { draft: false, mergeable_state: "clean" };
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
		lower[41] = {
			draft: false,
			mergeable_state: "blocked",
			merged_at: deadline,
		};
		await fixture.run(deadline);
		expect([...fixture.labels]).toEqual(["ready to merge"]);
	});
	// flint-disable-lines-end performance/loopAwaits
});
