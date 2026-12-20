import { spawnSync } from "node:child_process";
import { copyFileSync, renameSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
// Nothing that walks the repository's files looks in here.
const target = path.join(root, "node_modules/.cache/tsrs-binding");

const { error, status } = spawnSync(
	"cargo",
	["build", "--locked", "--release", "--target-dir", target],
	// rustup picks the toolchain from the rust-toolchain.toml in here.
	{ cwd: path.join(root, "tsrs-binding"), stdio: "inherit" },
);
if (error) {
	throw new Error("Could not run Cargo. Install Rust from https://rustup.rs.", {
		cause: error,
	});
}
if (status) {
	throw new Error(`Cargo failed with exit code ${status}.`);
}

const library =
	{
		darwin: "libflint_tsrs_binding.dylib",
		win32: "flint_tsrs_binding.dll",
	}[process.platform as string] ?? "libflint_tsrs_binding.so";

// Writing to a loaded addon makes macOS kill the processes that load it next, so the
// old one is replaced instead.
const binding = path.join(root, "tsrs.node");
const copy = `${binding}.${process.pid}`;
copyFileSync(path.join(target, "release", library), copy);
renameSync(copy, binding);
