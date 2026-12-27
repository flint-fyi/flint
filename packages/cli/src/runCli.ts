import { parseStandardArgv } from "parse-standard-args";

import { addFlintAssertionContext } from "@flint.fyi/utils";

import { formatUrl } from "./formatUrl.ts";
import { lspOptions, options } from "./options.ts";

export async function runCli(
	args: string[],
	packageVersion: string,
): Promise<number> {
	const parsed = parseStandardArgv(args, {
		commands: {
			lsp: {
				description:
					"Starts the Flint language server for editors, communicating over stdin and stdout.",
				options: lspOptions,
			},
		},
		description: [
			"Welcome to Flint!",
			"Flint is still very early stage and experimental.",
		].join("\n"),
		footer: `See ${formatUrl("flint.fyi", "flint.fyi")} for more information.`,
		name: "flint",
		options,
		version: {
			description: "Prints the current package version of Flint.",
			version: packageVersion,
		},
	});

	switch (parsed.type) {
		case "error":
			console.error(parsed.text);
			return 2;

		case "help":
		case "version":
			console.log(parsed.text);
			return 0;
	}

	if (parsed.command === "lsp") {
		const { startServer } = await import("@flint.fyi/lsp");
		startServer();
		return 0;
	}

	const { values } = parsed;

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
