#!/usr/bin/env node
import { enableCompileCache } from "node:module";

import packageData from "flint/package.json" with { type: "json" };

enableCompileCache();

await import("@flint.fyi/ts-patch/install-patch-hooks");

const { runCli } = await import("@flint.fyi/cli");
process.exitCode = await runCli(process.argv.slice(2), packageData.version);
