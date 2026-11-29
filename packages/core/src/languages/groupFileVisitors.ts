import { WeakCachedFactory } from "cached-factory";

import type { FileVisitors } from "../types/languages.ts";
import type { WithExitKeys } from "../types/visitors.ts";

/**
 * One rule's visitor for a node kind, bound to the services it'll be given.
 */
export type FileVisitorSubscription<Node> = (node: Node) => void;

/**
 * All rules' visitors for a file, grouped by node kind for a single AST walk.
 */
export interface GroupedFileVisitors<NodesByName> {
	enter: SubscriptionsByName<NodesByName> | undefined;
	exit: SubscriptionsByName<NodesByName> | undefined;
}

/**
 * A map of node names to nodes, where each node's `type` is its name.
 */
export type NodesKeyedByType<NodesByName> = {
	[Name in keyof NodesByName]: { type: Name };
};

/**
 * Subscriptions grouped by node name.
 * Read them with {@link runFileVisitorSubscriptions}, which looks them up by `node.type`.
 */
export interface SubscriptionsByName<NodesByName> {
	readonly nodesByName?: NodesByName;
	readonly subscriptions: Map<string, FileVisitorSubscription<never>[]>;
}

interface VisitorEntry {
	group: VisitorPhase;
	name: string;
	visitor: FileVisitorSubscription<never>;
}

type VisitorPhase = "enter" | "exit";

const exitSuffix = ":exit";

// Rules bind their visitors once, so each visitors object is grouped the same way for every file.
const visitorEntries = new WeakCachedFactory<object, readonly VisitorEntry[]>(
	(visitors) => {
		const entries: VisitorEntry[] = [];

		// Each visitor's node type depends on its key, which only runFileVisitorSubscriptions recovers.
		for (const [key, visitor] of Object.entries(
			visitors as Record<string, FileVisitorSubscription<never> | undefined>,
		)) {
			if (visitor) {
				entries.push({
					...(key.endsWith(exitSuffix)
						? { group: "exit", name: key.slice(0, -exitSuffix.length) }
						: { group: "enter", name: key }),
					visitor,
				});
			}
		}

		return entries;
	},
);

export function groupFileVisitors<NodesByName>(
	fileVisitors: readonly FileVisitors<WithExitKeys<NodesByName>>[],
): GroupedFileVisitors<NodesByName> {
	const enter = new Map<string, FileVisitorSubscription<never>[]>();
	const exit = new Map<string, FileVisitorSubscription<never>[]>();

	for (const visitors of fileVisitors) {
		for (const entry of visitorEntries.get(visitors)) {
			const group = entry.group === "enter" ? enter : exit;
			const subscriptions = group.get(entry.name);

			if (subscriptions) {
				subscriptions.push(entry.visitor);
			} else {
				group.set(entry.name, [entry.visitor]);
			}
		}
	}

	return {
		enter: enter.size ? { subscriptions: enter } : undefined,
		exit: exit.size ? { subscriptions: exit } : undefined,
	};
}

export function runFileVisitorSubscriptions<
	NodesByName extends NodesKeyedByType<NodesByName>,
>(
	subscriptionsByName: SubscriptionsByName<NodesByName>,
	node: NodesByName[keyof NodesByName],
): void {
	// keyof NodesByName may include numbers and symbols, but node types are always strings.
	const subscriptions = subscriptionsByName.subscriptions.get(
		node.type as string,
	);
	if (!subscriptions) {
		return;
	}

	// Subscriptions under node.type were registered for NodesByName[node.type],
	// and NodesKeyedByType makes that the only node type with this type key.
	for (const subscription of subscriptions as FileVisitorSubscription<
		typeof node
	>[]) {
		subscription(node);
	}
}
