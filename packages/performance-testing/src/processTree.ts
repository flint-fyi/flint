import path from "node:path";

export interface ProcessMemory {
	bytes: number;
	name: string;
}

export interface TreeProcess {
	id: number;
	name: string;
}

interface ListedProcess extends TreeProcess {
	parentId: number;
}

/**
 * Arguments for ps that print the same columns on Linux and macOS.
 */
export const listTreeArguments: readonly string[] = [
	"-A",
	"-o",
	"pid=",
	"-o",
	"ppid=",
	"-o",
	"comm=",
];

/**
 * Finds a process and everything it started.
 * The process itself comes first, as rootName: Linux lists a process under its
 * main thread's name, which Node.js changes.
 */
export function findProcessTree(
	listed: string,
	rootId: number,
	rootName: string,
): TreeProcess[] {
	const children = Map.groupBy(
		listed.split("\n").flatMap(parseListedProcess),
		(listedProcess) =>
			listedProcess.id === rootId ? undefined : listedProcess.parentId,
	);
	const tree = children.get(undefined) ?? [];

	for (const { id } of tree) {
		tree.push(...(children.get(id) ?? []));
	}

	return tree.map(({ id, name }) => ({
		id,
		name: id === rootId ? rootName : name,
	}));
}

/**
 * Pairs each process's resident memory, from ps printing `pid= rss=`, with its
 * name. Processes that exited aren't listed.
 */
export function readProcessMemory(
	listed: string,
	tree: readonly TreeProcess[],
): ProcessMemory[] {
	const bytes = new Map(
		Array.from(
			listed.matchAll(/^\s*(\d+)\s+(\d+)\s*$/gm),
			([, id, kibibytes]) => [Number(id), Number(kibibytes) * 1024],
		),
	);

	return tree.flatMap(({ id, name }) => {
		const processBytes = bytes.get(id);
		return processBytes ? [{ bytes: processBytes, name }] : [];
	});
}

function parseListedProcess(line: string): ListedProcess[] {
	const [id, parentId, ...words] = line.trim().split(/\s+/);
	const command = words.join(" ");

	// Linux marks processes that are exiting with <defunct>, while macOS puts the
	// name in parentheses, or leaves it out.
	const name = path.posix
		.basename(command.replace(/\s*<defunct>$/, ""))
		.replace(/^\((.+)\)$/, "$1");

	return name ? [{ id: Number(id), name, parentId: Number(parentId) }] : [];
}
