import { z } from "astro/zod";

import type { PlaygroundAstNode, PlaygroundWorkerMessage } from "./types.ts";

const offsetSchema = z.int().nonnegative();

const astNodeSchema = z.object({
	end: offsetSchema,
	kind: z.string(),
	properties: z.record(z.string(), z.unknown()),
	start: offsetSchema,
	text: z.string().optional(),
});

const reportSchema = z
	.object({
		begin: offsetSchema,
		column: offsetSchema,
		end: offsetSchema,
		id: z.string(),
		line: offsetSchema,
		message: z.string(),
		source: z.enum(["flint", "language"]),
		// Rules choose their URLs, so this keeps out others such as javascript: ones.
		url: z.url({ protocol: /^https$/ }).optional(),
	})
	.refine((report) => report.begin <= report.end);

const messageSchema: z.ZodType<PlaygroundWorkerMessage> = z.discriminatedUnion(
	"kind",
	[
		z.object({ kind: z.literal("ready") }),
		z.object({ error: z.string(), id: z.int(), kind: z.literal("failure") }),
		z.object({
			files: z.record(
				z.string(),
				z.object({
					ast: z.custom<PlaygroundAstNode>(isAst).optional(),
					reports: z.array(reportSchema),
				}),
			),
			id: z.int(),
			kind: z.literal("success"),
		}),
	],
);

/**
 * Parses and checks a JSON message from the sandbox, where untrusted code could have sent it.
 */
export function parsePlaygroundMessage(
	message: unknown,
): PlaygroundWorkerMessage | undefined {
	if (typeof message !== "string") {
		return undefined;
	}

	try {
		return messageSchema.parse(JSON.parse(message));
	} catch {
		return undefined;
	}
}

/**
 * Checks an AST one level at a time, since long expressions nest too deeply for recursion.
 */
function isAst(root: unknown): boolean {
	let nodes = [root];

	while (nodes.length) {
		const children: unknown[] = [];

		for (const node of nodes) {
			const { data } = astNodeSchema.safeParse(node);
			if (!data) {
				return false;
			}

			for (const child of Object.values(data.properties).flat()) {
				children.push(child);
			}
		}

		nodes = children;
	}

	return true;
}
