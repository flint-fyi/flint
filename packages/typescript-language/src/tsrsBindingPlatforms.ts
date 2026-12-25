import { readFileSync } from "node:fs";

export interface TsrsBindingPlatform {
	cpu: string;
	libc?: "glibc" | "musl";
	os: string;

	/** The Rust target that the addon is built for. */
	target: string;
}

/**
 * Platforms that `@flint.fyi/tsrs-binding-<name>` packages are published for,
 * named the way the `tsrs` npm package names its own platform packages.
 * There is no win32-arm64, as corosensei doesn't support Windows on Arm.
 */
export const tsrsBindingPlatforms: Record<string, TsrsBindingPlatform> = {
	"darwin-arm64": {
		cpu: "arm64",
		os: "darwin",
		target: "aarch64-apple-darwin",
	},
	"darwin-x64": { cpu: "x64", os: "darwin", target: "x86_64-apple-darwin" },
	"linux-arm64-gnu": {
		cpu: "arm64",
		libc: "glibc",
		os: "linux",
		target: "aarch64-unknown-linux-gnu",
	},
	"linux-arm64-musl": {
		cpu: "arm64",
		libc: "musl",
		os: "linux",
		target: "aarch64-unknown-linux-musl",
	},
	"linux-x64-gnu": {
		cpu: "x64",
		libc: "glibc",
		os: "linux",
		target: "x86_64-unknown-linux-gnu",
	},
	"linux-x64-musl": {
		cpu: "x64",
		libc: "musl",
		os: "linux",
		target: "x86_64-unknown-linux-musl",
	},
	"win32-x64": { cpu: "x64", os: "win32", target: "x86_64-pc-windows-msvc" },
};

interface ProcessReport {
	header?: { glibcVersionRuntime?: string };
	sharedObjects?: string[];
}

/** Names this process's platform, whether or not a binding is published for it. */
export function getTsrsBindingPlatformName(
	platform: string = process.platform,
	arch: string = process.arch,
): string {
	const name = `${platform}-${arch}`;
	if (platform !== "linux") {
		return name;
	}

	return `${name}-${isMusl() ? "musl" : "gnu"}`;
}

function getProcessReport(): ProcessReport | undefined {
	// Node.js has this setting, which its types are missing.
	const settings = process.report as typeof process.report & {
		excludeNetwork: boolean;
	};
	const { excludeNetwork } = settings;
	try {
		// Reports otherwise look up the host names of open sockets, which can
		// take seconds.
		settings.excludeNetwork = true;
		return settings.getReport();
	} catch {
		return undefined;
	} finally {
		settings.excludeNetwork = excludeNetwork;
	}
}

/** Whether this Node.js runs on musl rather than glibc. */
function isMusl(): boolean {
	const report = getProcessReport();
	if (report?.header?.glibcVersionRuntime) {
		return false;
	}
	if (
		report?.sharedObjects?.some((file) => /(?:ld|libc)[-.]musl-/.test(file))
	) {
		return true;
	}

	try {
		return readFileSync("/usr/bin/ldd", "utf8").includes("musl");
	} catch {
		return false;
	}
}
