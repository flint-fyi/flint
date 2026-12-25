import { beforeEach, describe, expect, it, vi } from "vitest";
import ansiSerializer from "vitest-ansi-serializer";

import { startServer } from "@flint.fyi/lsp";
import { addFlintAssertionContext } from "@flint.fyi/utils";

import { createRendererFactory } from "./renderers/createRendererFactory.ts";
import { runCli } from "./runCli.ts";
import { runCliOnce } from "./runCliOnce.ts";
import { runCliWatch } from "./runCliWatch.ts";

expect.addSnapshotSerializer(ansiSerializer);

const disposeRenderer = vi.fn();
const ephemeralHost = { name: "ephemeral" };
const getRenderer = vi.fn(() => ({ dispose: disposeRenderer }));
const host = { getCurrentDirectory: () => "/cwd" };

vi.mock("@flint.fyi/core", () => ({
	createEphemeralLinterHost: () => ephemeralHost,
	findConfigFileName: () => "flint.config.ts",
}));

vi.mock("@flint.fyi/core/node", () => ({
	createDiskBackedLinterHost: () => host,
}));

vi.mock("@flint.fyi/lsp", () => ({
	startServer: vi.fn(),
}));

vi.mock("@flint.fyi/ts-patch/install-patch", () => ({}));

vi.mock("@flint.fyi/utils", () => ({
	addFlintAssertionContext: vi.fn((error: unknown) => error),
}));

vi.mock("./renderers/createRendererFactory.ts", () => ({
	createRendererFactory: vi.fn(() => getRenderer),
}));

vi.mock("./runCliOnce.ts", () => ({
	runCliOnce: vi.fn(() => ({ exitCode: 1 })),
}));

vi.mock("./runCliWatch.ts", () => ({
	runCliWatch: vi.fn(),
}));

const packageVersion = "1.2.3";

describe(runCli, () => {
	const mockError = vi.fn();
	const mockLog = vi.fn();

	beforeEach(() => {
		vi.spyOn(console, "error").mockImplementation(mockError);
		vi.spyOn(console, "log").mockImplementation(mockLog);
	});

	it("should start the language server when the lsp command is provided", async () => {
		const exitCode = await runCli(["lsp"], packageVersion);

		expect(exitCode).toBe(0);
		expect(startServer).toHaveBeenCalledExactlyOnceWith();
		expect(createRendererFactory).not.toHaveBeenCalled();
	});

	it("should start the language server when lsp is provided with flags added by language clients", async () => {
		const exitCode = await runCli(
			["lsp", "--stdio", "--clientProcessId=123"],
			packageVersion,
		);

		expect(exitCode).toBe(0);
		expect(startServer).toHaveBeenCalledExactlyOnceWith();
	});

	it("should print the lsp command's help instead of starting the language server when lsp --help is provided", async () => {
		const exitCode = await runCli(["lsp", "--help"], packageVersion);

		expect(exitCode).toBe(0);
		expect(mockLog.mock.calls[0]?.[0]).toMatchInlineSnapshot(`
			"Usage: flint lsp [options]

			Starts the Flint language server for editors, communicating over stdin and stdout.

			Options:
			      --clientProcessId <pid>  Process ID of the editor, so the language server exits if the editor does.
			      --stdio                  Communicates over stdin and stdout, which the language server always does.
			  -h, --help                   Show this help message"
		`);
		expect(startServer).not.toHaveBeenCalled();
	});

	it("should print an error when lsp is provided with a flag from the root command", async () => {
		const exitCode = await runCli(["lsp", "--fix"], packageVersion);

		expect(exitCode).toBe(2);
		expect(mockError.mock.calls).toMatchInlineSnapshot(`
			[
			  [
			    "Unknown flag: --fix
			Run 'flint lsp --help' for usage.",
			  ],
			]
		`);
		expect(startServer).not.toHaveBeenCalled();
	});

	it("should print a suggestion when a command is misspelled", async () => {
		const exitCode = await runCli(["lps"], packageVersion);

		expect(exitCode).toBe(2);
		expect(mockError.mock.calls).toMatchInlineSnapshot(`
			[
			  [
			    "Unexpected argument: lps (did you mean lsp?)
			Run 'flint --help' for usage.",
			  ],
			]
		`);
		expect(createRendererFactory).not.toHaveBeenCalled();
		expect(startServer).not.toHaveBeenCalled();
	});

	it("should not start the language server when the lsp command is not provided", async () => {
		const exitCode = await runCli([], packageVersion);

		expect(exitCode).toBe(1);
		expect(startServer).not.toHaveBeenCalled();
	});

	it("should print help when --help is provided", async () => {
		const exitCode = await runCli(["--help"], packageVersion);

		expect(exitCode).toBe(0);
		expect(mockLog.mock.calls[0]?.[0]).toMatchInlineSnapshot(`
			"flint 1.2.3

			Usage: flint [command] [options]

			Welcome to Flint!
			Flint is still very early stage and experimental.

			Commands:
			  lsp  Starts the Flint language server for editors, communicating over stdin and stdout.

			Options:
			      --cache-ignore                       Whether to ignore any existing cache data on disk. This will cause a full re-lint of all linted files.
			      --cache-location <path>              The path to the cache file or directory to use.
			      --fix                                Enables auto-fixing 'fixes' from rule reports.
			      --fix-suggestions <suggestion>       Enables auto-fixing any number of specific 'suggestions' from rule reports. (repeatable)
			      --interactive                        Whether to run Flint with an interactive 'one file at a time' viewer.
			      --presenter <brief|detailed|github>  Which 'presenter' to output results using: brief (default), detailed, or github.
			      --skip-formatting                    Whether to skip formatting after linting.
			      --skip-language-reports              Whether to skip generating language reports after linting.
			      --watch                              Whether to keep the linting process running, re-linting files as they change.
			  -h, --help                               Show this help message
			  -v, --version                            Prints the current package version of Flint.

			See <link url=flint.fyi>flint.fyi</link> for more information."
		`);
		expect(createRendererFactory).not.toHaveBeenCalled();
	});

	it("should print the package version when --version is provided", async () => {
		const exitCode = await runCli(["--version"], packageVersion);

		expect(exitCode).toBe(0);
		expect(mockLog).toHaveBeenCalledWith(packageVersion);
		expect(createRendererFactory).not.toHaveBeenCalled();
	});

	it("should print a suggestion when an unknown flag is provided", async () => {
		const exitCode = await runCli(["--fx"], packageVersion);

		expect(exitCode).toBe(2);
		expect(mockError.mock.calls).toMatchInlineSnapshot(`
			[
			  [
			    "Unknown flag: --fx (did you mean --fix?)
			Run 'flint --help' for usage.",
			  ],
			]
		`);
		expect(createRendererFactory).not.toHaveBeenCalled();
	});

	it("should print an error when an invalid presenter is provided", async () => {
		const exitCode = await runCli(["--presenter", "unknown"], packageVersion);

		expect(exitCode).toBe(2);
		expect(mockError.mock.calls).toMatchInlineSnapshot(`
			[
			  [
			    "--presenter: Expected "brief", "detailed", or "github", received "unknown".
			Run 'flint --help' for usage.",
			  ],
			]
		`);
		expect(createRendererFactory).not.toHaveBeenCalled();
	});

	it("should print an error when a positional argument is provided", async () => {
		const exitCode = await runCli(["src"], packageVersion);

		expect(exitCode).toBe(2);
		expect(mockError.mock.calls).toMatchInlineSnapshot(`
			[
			  [
			    "Unexpected argument: src
			Run 'flint --help' for usage.",
			  ],
			]
		`);
		expect(createRendererFactory).not.toHaveBeenCalled();
	});

	it("should pass parsed values to a single run when --watch is not provided", async () => {
		const exitCode = await runCli(
			[
				"--cache-location",
				"node_modules/.cache/flint",
				"--fix",
				"--fix-suggestions",
				"first",
				"--fix-suggestions",
				"second",
				"--presenter",
				"detailed",
				"--skip-formatting",
			],
			packageVersion,
		);
		const values = {
			"cache-location": "node_modules/.cache/flint",
			fix: true,
			"fix-suggestions": ["first", "second"],
			presenter: "detailed",
			"skip-formatting": true,
		};

		expect(exitCode).toBe(1);
		expect(createRendererFactory).toHaveBeenCalledWith(
			host,
			"flint.config.ts",
			values,
		);
		expect(runCliOnce).toHaveBeenCalledWith(
			ephemeralHost,
			"flint.config.ts",
			{ dispose: disposeRenderer },
			values,
		);
		expect(disposeRenderer).toHaveBeenCalled();
	});

	it("should pass parsed values and raw args to watch mode when --watch is provided", async () => {
		const args = ["--watch", "--interactive", "--cache-ignore"];

		const exitCode = await runCli(args, packageVersion);

		expect(exitCode).toBe(0);
		expect(runCliWatch).toHaveBeenCalledWith(
			host,
			"flint.config.ts",
			getRenderer,
			{ "cache-ignore": true, interactive: true, watch: true },
			args,
		);
		expect(mockLog).toHaveBeenCalledWith("👋 Thanks for using Flint!");
	});

	it("should add assertion context to errors thrown while running", async () => {
		const args = ["--fix"];
		const error = new Error("Oh no!");
		vi.mocked(runCliOnce).mockRejectedValueOnce(error);

		await expect(runCli(args, packageVersion)).rejects.toBe(error);
		expect(addFlintAssertionContext).toHaveBeenCalledWith(error, args);
	});
});
