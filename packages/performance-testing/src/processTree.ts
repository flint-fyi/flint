import path from "node:path";

export interface ProcessMemory {
	bytes: number;
	name: string;
}

interface ListedProcess extends ProcessMemory {
	id: number;
	parentId: number;
}

/**
 * Arguments for ps that print the same columns on Linux and macOS.
 * On macOS, ucomm takes half as long as comm, which finds each process's path.
 */
export const listProcessesArguments: readonly string[] = [
	"-A",
	"-o",
	"pid=",
	"-o",
	"ppid=",
	"-o",
	"rss=",
	"-o",
	"ucomm=",
];

/**
 * Finds a process and everything it started, from what ps listed.
 * The process itself comes first, as rootName: Linux lists a process under its
 * main thread's name, which Node.js changes.
 */
export function findProcessTree(
	listed: string,
	rootId: number,
	rootName: string,
): ProcessMemory[] {
	const children = Map.groupBy(
		listed.split("\n").flatMap(parseListedProcess),
		(listedProcess) =>
			listedProcess.id === rootId ? undefined : listedProcess.parentId,
	);
	const tree = children.get(undefined) ?? [];

	for (const { id } of tree) {
		tree.push(...(children.get(id) ?? []));
	}

	return tree.map(({ bytes, id, name }) => ({
		bytes,
		name: id === rootId ? rootName : name,
	}));
}

function parseListedProcess(line: string): ListedProcess[] {
	const [id, parentId, kibibytes, ...words] = line.trim().split(/\s+/);
	const command = words.join(" ");

	// Linux marks processes that are exiting with <defunct>, while macOS puts the
	// name in parentheses, or leaves it out.
	const name = path.posix
		.basename(command.replace(/\s*<defunct>$/, ""))
		.replace(/^\((.+)\)$/, "$1");

	return name
		? [
				{
					bytes: Number(kibibytes) * 1024,
					id: Number(id),
					name,
					parentId: Number(parentId),
				},
			]
		: [];
}
