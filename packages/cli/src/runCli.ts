import { parseArgs } from "node:util";

import { addFlintAssertionContext } from "@flint.fyi/utils";

import { formatUrl } from "./formatUrl.ts";
import { options } from "./options.ts";

export async function runCli(
	args: string[],
	packageVersion: string,
): Promise<number> {
	if (args[0] === "lsp") {
		await import("@flint.fyi/ts-patch/install-patch");
		const { startServer } = await import("@flint.fyi/lsp");
		startServer();
		return 0;
	}

	const { values } = parseArgs({
		args,
		options,
		strict: true,
	});

	if (values.help) {
		console.log("Welcome to Flint!");
		console.log("Flint is still very early stage and experimental.");
		console.log("");
		console.log("Commands:");
		console.log("");
		console.log("  lsp");
		console.log(
			"    Starts the Flint language server for editors, communicating over stdin and stdout.",
		);
		console.log("");
		console.log("Options:");
		console.log("");
		console.log("  --cache-ignore");
		console.log(
			"    Whether to ignore any existing cache data on disk. This will cause a full re-lint of all linted files.",
		);
		console.log("");
		console.log("  --cache-location <path>");
		console.log("    The path to the cache file or directory to use.");
		console.log("");
		console.log("  --fix");
		console.log("    Enables auto-fixing 'fixes' from rule reports.");
		console.log("");
		console.log("  --fix-suggestions <suggestion>");
		console.log(
			"    Enables auto-fixing any number of specific 'suggestions' from rule reports.",
		);
		console.log("");
		console.log("  --interactive");
		console.log(
			"    Whether to run Flint with an interactive 'one file at a time' viewer.",
		);
		console.log("");
		console.log("  --presenter <brief|detailed>");
		console.log(
			"    Which 'presenter' to output results using: brief (default) or detailed.",
		);
		console.log("");
		console.log("  --skip-formatting");
		console.log("    Whether to skip formatting after linting.");
		console.log("");
		console.log("  --skip-language-reports");
		console.log(
			"    Whether to skip generating language reports after linting.",
		);
		console.log("");
		console.log("  --version");
		console.log("    Prints the current package version of Flint.");
		console.log("");
		console.log("  --watch");
		console.log(
			"    Whether to keep the linting process running, re-linting files as they change.",
		);
		console.log("");
		console.log(
			`See ${formatUrl("flint.fyi", "flint.fyi")} for more information.`,
		);
		return 0;
	}

	if (values.version) {
		console.log(packageVersion);
		return 0;
	}

	try {
		const [
			{ createEphemeralLinterHost, findConfigFileName },
			{ createDiskBackedLinterHost },
		] = await Promise.all([
			import("@flint.fyi/core"),
			import("@flint.fyi/core/node"),
		]);

		const host = createDiskBackedLinterHost(process.cwd());
		const cwd = host.getCurrentDirectory();
		const configFileName = await findConfigFileName(host);
		if (!configFileName) {
			console.error(`No flint.config.* file found in ${cwd}.`);
			console.error(
				"The Flint CLI auto-initializer is not yet implemented. Check back soon!",
			);
			console.error(
				`In the meantime, why not join ${formatUrl("https://flint.fyi/discord/", "flint.fyi/discord")} and chat with us? ❤️`,
			);
			return 2;
		}

		const { createRendererFactory } =
			await import("./renderers/createRendererFactory.ts");
		const getRenderer = await createRendererFactory(
			host,
			configFileName,
			values,
		);

		if (values.watch) {
			const { runCliWatch } = await import("./runCliWatch.ts");
			await runCliWatch(host, configFileName, getRenderer, values, args);
			console.log("👋 Thanks for using Flint!");
			return 0;
		}

		const { runCliOnce } = await import("./runCliOnce.ts");
		const renderer = getRenderer();
		try {
			const { exitCode, lintResults } = await runCliOnce(
				createEphemeralLinterHost(host),
				configFileName,
				renderer,
				values,
			);

			if (lintResults && renderer.onQuit) {
				const quit: PromiseWithResolvers<void> = Promise.withResolvers();
				renderer.onQuit(quit.resolve);
				await quit.promise;
			}

			return exitCode;
		} finally {
			renderer.dispose?.();
		}
	} catch (error) {
		throw addFlintAssertionContext(error, args);
	}
}
