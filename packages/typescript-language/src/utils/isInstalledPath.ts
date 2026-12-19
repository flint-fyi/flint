const nodeModulesSegment = "/node_modules/";

// https://github.com/npm/validate-npm-package-name, allowing the capital letters of older packages
const packageNamePattern = /^(?:@[\da-z~-][\w.~-]*\/)?[\da-z~-][\w.~-]*$/i;

/**
 * Whether a path is in a package that a package manager installed,
 * which the cache tracks through package managers' install state files instead.
 * The package is the one under the last node_modules segment, as in store paths such as
 * `node_modules/.pnpm/@types+node@1.0.0/node_modules/@types/node`.
 * Directories whose names npm doesn't allow, such as SvelteKit's generated `$app` or Prisma's `.prisma`, are generated rather than installed.
 */
export function isInstalledPath(path: string): boolean {
	const index = path.lastIndexOf(nodeModulesSegment);
	if (index === -1) {
		return false;
	}

	const segments = path.slice(index + nodeModulesSegment.length).split("/");
	const packageName = segments
		.slice(0, segments[0]?.startsWith("@") ? 2 : 1)
		.join("/");
	return packageNamePattern.test(packageName);
}
