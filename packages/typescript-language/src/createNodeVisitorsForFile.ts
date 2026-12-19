import type { Node, SyntaxKind } from "typescript";

import type {
	FileVisitorSubscription,
	GroupedFileVisitors,
	RuleVisitor,
	SubscriptionsByName,
} from "@flint.fyi/core";

import type { TypeScriptNodesByName, TypeScriptNodeVisitors } from "./nodes.ts";
import { NodeSyntaxKinds } from "./nodeSyntaxKinds.ts";
import type { TypeScriptFileServices } from "./types/services.ts";

/**
 * All visitor subscriptions for a file, along with the callback to run on them.
 */
export interface NodeVisitorsForFile {
	enter: NodeVisitorSubscriptionsByKind | undefined;
	exit: NodeVisitorSubscriptionsByKind | undefined;
	visit: (node: Node) => void;
}

/**
 * For each node, the visitor subscriptions that will run when that node is visited.
 */
export type NodeVisitorSubscriptions = FileVisitorSubscription<
	never,
	TypeScriptFileServices
>[];

/**
 * For each node kind that has visitors registered, its associated subscriptions.
 */
type NodeVisitorSubscriptionsByKind = Partial<
	Record<SyntaxKind, NodeVisitorSubscriptions>
>;

/**
 * Given all rule visitors for a file, collects them into a single {@link NodeVisitorsForFile}.
 */
export function createNodeVisitorsForFile(
	grouped: GroupedFileVisitors<TypeScriptNodeVisitors, TypeScriptFileServices>,
): NodeVisitorsForFile | undefined {
	const enter = grouped.enter && createSubscriptionsByKind(grouped.enter);
	const exit = grouped.exit && createSubscriptionsByKind(grouped.exit);

	if (enter) {
		const visit = exit
			? (node: Node) => {
					const entering = enter[node.kind];
					if (entering !== undefined) {
						runNodeVisitorSubscriptions(entering, node);
					}

					node.forEachChild(visit);

					const exiting = exit[node.kind];
					if (exiting !== undefined) {
						runNodeVisitorSubscriptions(exiting, node);
					}
				}
			: (node: Node) => {
					const entering = enter[node.kind];
					if (entering !== undefined) {
						runNodeVisitorSubscriptions(entering, node);
					}

					node.forEachChild(visit);
				};

		return { enter, exit, visit };
	}

	if (exit) {
		const visit = (node: Node) => {
			node.forEachChild(visit);

			const exiting = exit[node.kind];
			if (exiting !== undefined) {
				runNodeVisitorSubscriptions(exiting, node);
			}
		};

		return { enter, exit, visit };
	}

	return undefined;
}

/**
 * Runs subscriptions that were registered under `node.kind`'s name.
 */
export function runNodeVisitorSubscriptions(
	subscriptions: NodeVisitorSubscriptions,
	node: Node,
): void {
	// Callers pass the subscriptions registered under node.kind's name, and TypeScriptNodeVisitors
	// ensures that name's AST type has that kind, but typescript's Node isn't a union TypeScript can narrow.
	for (const { services, visitor } of subscriptions) {
		(visitor as RuleVisitor<Node, TypeScriptFileServices>)(node, services);
	}
}

function createSubscriptionsByKind<NodesByName>(
	group: SubscriptionsByName<NodesByName, TypeScriptFileServices>,
): NodeVisitorSubscriptionsByKind {
	const byKind = Object.create(null) as NodeVisitorSubscriptionsByKind;

	for (const [name, subscriptions] of group.subscriptions) {
		// Names come from visitor keys typed as TypeScriptNodesByName keys, with any :exit suffix removed.
		byKind[NodeSyntaxKinds[name as keyof TypeScriptNodesByName]] =
			subscriptions;
	}

	return byKind;
}
