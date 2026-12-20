import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFileSync,
	existsSync,
	readdirSync,
	readFileSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import {
	getTsrsBindingPlatformName,
	tsrsBindingPlatforms,
} from "../src/tsrsBindingPlatforms.ts";

interface CargoMetadata {
	packages: CargoPackage[];
	resolve: {
		nodes: {
			deps: { dep_kinds: { kind: null | string }[]; pkg: string }[];
			id: string;
		}[];
		root: string;
	};
}

interface CargoPackage {
	id: string;
	license: null | string;
	license_file: null | string;
	links: null | string;
	manifest_path: string;
	name: string;
	repository: null | string;
	targets: { kind: string[] }[];
	version: string;
}

const { values } = parseArgs({
	options: {
		// Builds for a platform other than this machine's, into its package only.
		platform: { type: "string" },
		// Links with Zig, which can build for musl from a glibc host.
		zig: { type: "boolean" },
	},
});

const root = path.join(import.meta.dirname, "..");
const crate = path.join(root, "tsrs-binding");
// Nothing that walks the repository's files looks in here.
const targetDirectory = path.join(root, "node_modules/.cache/tsrs-binding");

const platformName = values.platform ?? getTsrsBindingPlatformName();
const platform = Object.hasOwn(tsrsBindingPlatforms, platformName)
	? tsrsBindingPlatforms[platformName]
	: undefined;
if (!platform && values.platform) {
	throw new Error(
		`There is no tsrs binding package for ${platformName}. Known platforms: ${Object.keys(tsrsBindingPlatforms).join(", ")}.`,
	);
}

// On musl, Rust would otherwise link the C library into the addon, and the
// process would then run two copies of it. On Windows, linking it in means
// the addon doesn't need the Visual C++ runtime to be installed.
const crtStatic =
	platform?.libc === "musl"
		? "-crt-static"
		: platform?.os === "win32"
			? "+crt-static"
			: undefined;
const rustFlags = platform &&
	crtStatic && {
		[`CARGO_TARGET_${platform.target.toUpperCase().replaceAll("-", "_")}_RUSTFLAGS`]: `-C target-feature=${crtStatic}`,
	};

if (values.platform && platform) {
	// CI machines only have their own platform's standard library.
	run("rustup", ["toolchain", "install"]);
	run("rustup", ["target", "add", platform.target]);
}

run("cargo", [
	values.zig ? "zigbuild" : "build",
	"--locked",
	"--release",
	...(platform ? ["--target", platform.target] : []),
	"--target-dir",
	targetDirectory,
]);

const library = path.join(
	targetDirectory,
	platform?.target ?? "",
	"release",
	{
		darwin: "libflint_tsrs_binding.dylib",
		win32: "flint_tsrs_binding.dll",
	}[platform?.os ?? process.platform] ?? "libflint_tsrs_binding.so",
);

// Platforms without a package can still use a build in Flint's repository.
if (platform) {
	const packageDirectory = path.join(root, "npm", platformName);
	replaceFile(library, path.join(packageDirectory, "tsrs.node"));
	writeFileSync(
		path.join(packageDirectory, "THIRD-PARTY-NOTICES.txt"),
		createNotices(platformName, platform.target),
	);
}

// The loader prefers this file, so only a build for this machine writes it.
if (!values.platform) {
	replaceFile(library, path.join(root, "tsrs.node"));
}

function run(command: string, commandArguments: string[]): string {
	const { error, status, stdout } = spawnSync(command, commandArguments, {
		// rustup picks the toolchain from the rust-toolchain.toml in here.
		cwd: crate,
		encoding: "utf8",
		env: { ...process.env, ...rustFlags },
		maxBuffer: 1 << 30,
		stdio: ["inherit", "pipe", "inherit"],
	});
	if (error) {
		throw new Error(
			`Could not run ${command}. Install Rust from https://rustup.rs.`,
			{ cause: error },
		);
	}
	if (status) {
		throw new Error(`${command} failed with exit code ${status}.`);
	}

	return stdout;
}

// Writing to a loaded addon makes macOS kill the processes that load it next, so
// the old one is replaced instead.
function replaceFile(source: string, destination: string): void {
	const copy = `${destination}.${process.pid}`;
	copyFileSync(source, copy);
	renameSync(copy, destination);
}

/** Lists the crates linked into the addon, with the texts of their licenses. */
function createNotices(name: string, target: string): string {
	const metadata = JSON.parse(
		run("cargo", [
			"metadata",
			"--format-version",
			"1",
			"--locked",
			"--filter-platform",
			target,
		]),
	) as CargoMetadata;
	const nodes = new Map(metadata.resolve.nodes.map((node) => [node.id, node]));
	const packages = new Map(
		metadata.packages.map((cratePackage) => [cratePackage.id, cratePackage]),
	);

	// Build scripts, procedural macros and their dependencies run while
	// building, and aren't part of the addon.
	const linked = new Set<string>();
	const pending = [metadata.resolve.root];
	for (let id = pending.pop(); id; id = pending.pop()) {
		for (const dependency of nodes.get(id)?.deps ?? []) {
			if (
				dependency.dep_kinds.some(({ kind }) => kind === null) &&
				!linked.has(dependency.pkg) &&
				!packages
					.get(dependency.pkg)
					?.targets.some(({ kind }) => kind.includes("proc-macro"))
			) {
				linked.add(dependency.pkg);
				pending.push(dependency.pkg);
			}
		}
	}

	const crates = Array.from(linked, (id) => packages.get(id))
		.filter((cratePackage) => cratePackage !== undefined)
		.toSorted((first, second) =>
			`${first.name}@${first.version}`.localeCompare(
				`${second.name}@${second.version}`,
			),
		);
	const users = new Map<string, { names: string[]; text: string }>();
	const lines = [
		`The tsrs binding for ${name} is Flint's code, under the MIT license (https://github.com/flint-fyi/flint/blob/main/LICENSE.md), built with these Rust crates:`,
		"",
	];

	for (const cratePackage of crates) {
		const crateName = `${cratePackage.name}@${cratePackage.version}`;
		const texts = readLicenseTexts(cratePackage);
		lines.push(
			`- ${crateName}: ${cratePackage.license ?? "see its license text"}${cratePackage.repository ? ` (${cratePackage.repository})` : ""}`,
		);
		for (const text of texts) {
			const hash = createHash("sha256").update(text).digest("hex");
			const user = users.get(hash) ?? { names: [], text };
			user.names.push(crateName);
			users.set(hash, user);
		}
	}

	for (const { names, text } of users.values()) {
		lines.push(
			"",
			"=".repeat(80),
			`From: ${names.join(", ")}`,
			"=".repeat(80),
			"",
			text.trimEnd(),
		);
	}

	return `${lines.join("\n")}\n`;
}

function readLicenseTexts(cratePackage: CargoPackage): string[] {
	const directory = path.dirname(cratePackage.manifest_path);
	const files = new Set(
		// Crates that link a native library vendor its sources, with its license.
		readdirSync(directory, {
			recursive: !!cratePackage.links,
			withFileTypes: true,
		})
			.filter(
				(entry) =>
					entry.isFile() &&
					/^(?:copying|copyright|licen[cs]e|notice)/i.test(entry.name),
			)
			.map((entry) => path.join(entry.parentPath, entry.name)),
	);
	if (cratePackage.license_file) {
		files.add(path.resolve(directory, cratePackage.license_file));
	}

	const texts = Array.from(files)
		.filter((file) => existsSync(file))
		.toSorted()
		.map((file) => readFileSync(file, "utf8"));
	if (texts.length) {
		return texts;
	}

	// Some crates are published without their repository's license text.
	const copy = path.join(
		crate,
		"licenses",
		`${path.basename(cratePackage.repository?.replace(/(?:\.git)?\/*$/, "") ?? cratePackage.name)}.txt`,
	);
	if (!existsSync(copy)) {
		throw new Error(
			`${cratePackage.name}@${cratePackage.version} has no license text. Add its license from its repository as ${copy}.`,
		);
	}

	return [readFileSync(copy, "utf8")];
}
