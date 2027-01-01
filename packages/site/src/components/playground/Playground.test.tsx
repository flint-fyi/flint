// @vitest-environment happy-dom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { defaultPlaygroundConfig } from "~/playground/playgroundConfig.ts";
import {
	decodePlaygroundHash,
	encodePlaygroundHash,
} from "~/playground/playgroundHash.ts";
import type {
	PlaygroundFileResult,
	PlaygroundPlugin,
	PlaygroundReport,
} from "~/playground/types.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Playground } from "./Playground.tsx";
import { FakeWorker } from "./test-utils/FakeWorker.ts";
import { ignoreReplaceStateEvents } from "./test-utils/ignoreReplaceStateEvents.ts";

const report: PlaygroundReport = {
	begin: 0,
	column: 0,
	end: 6,
	id: "ts/debuggerStatements",
	line: 0,
	message: "Debugger!",
	source: "flint",
};
const indexResult: PlaygroundFileResult = {
	ast: { end: 6, kind: "SourceFile", properties: {}, start: 0 },
	reports: [report],
};

const plugins: PlaygroundPlugin[] = [
	{
		id: "ts",
		name: "TypeScript",
		presets: ["logical", "stylistic"],
		rules: [
			{
				description: "Reports using debugger statements.",
				id: "debuggerStatements",
				presets: ["logical"],
			},
		],
	},
];

function getStatus(): null | string {
	return screen.getByRole("status").textContent;
}

async function renderPlayground(): Promise<void> {
	document.documentElement.className = "playground-loading";
	render(<Playground plugins={plugins} />);

	await waitFor(() => {
		expect(document.documentElement.className).toBe("");
	});
}

async function respond(
	files: Record<string, PlaygroundFileResult>,
): Promise<void> {
	await waitFor(() => {
		expect(FakeWorker.latest.postMessage).toHaveBeenCalled();
	});

	act(() => {
		const { id } = FakeWorker.latest.latestRequest;
		FakeWorker.latest.send({ files, id, kind: "success" });
	});
}

describe(Playground, () => {
	let stopIgnoringEvents: () => void;

	beforeEach(() => {
		stopIgnoringEvents = ignoreReplaceStateEvents();
		FakeWorker.instances = [];
		history.replaceState(undefined, "", "/play");
		vi.stubGlobal("Worker", FakeWorker);
	});

	afterEach(() => {
		cleanup();
		stopIgnoringEvents();
		vi.unstubAllGlobals();
	});

	it("shows reports for the active file once linted", async () => {
		await renderPlayground();

		expect(screen.getByText("Loading Flint…")).toBeDefined();

		await respond({ "index.ts": indexResult });

		expect(screen.getByText("Debugger!")).toBeDefined();
		expect(getStatus()).toBe("1 report in index.ts");
	});

	it("shows an error when linting fails", async () => {
		await renderPlayground();
		await waitFor(() => {
			expect(FakeWorker.latest.postMessage).toHaveBeenCalled();
		});
		act(() => {
			const { id } = FakeWorker.latest.latestRequest;
			FakeWorker.latest.send({ error: "Oh no!", id, kind: "failure" });
		});

		expect(screen.getByRole("alert").textContent).toBe(
			"Flint failed to lint these files: Oh no!",
		);
	});

	it("switches between output views", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult });

		fireEvent.click(screen.getByRole("tab", { name: "AST" }));

		expect(screen.getByRole("button", { name: "SourceFile" })).toBeDefined();

		fireEvent.click(screen.getByRole("tab", { name: "AST JSON" }));

		expect(screen.getByRole("tabpanel", { name: "AST JSON" }).textContent).toBe(
			JSON.stringify(indexResult.ast, undefined, 2),
		);
	});

	it("moves between output views with the arrow keys", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult });
		const tabs = screen.getByRole("tablist", { name: "Output view" });

		fireEvent.keyDown(tabs, { key: "ArrowLeft" });

		const configTab = screen.getByRole("tab", { name: "Config" });
		expect(configTab.getAttribute("aria-selected")).toBe("true");
		expect(document.activeElement).toBe(configTab);
		expect(screen.getByRole("tabpanel", { name: "Config" })).toBeDefined();

		fireEvent.keyDown(tabs, { key: "ArrowRight" });
		fireEvent.keyDown(tabs, { key: "ArrowRight" });

		expect(screen.getByRole("tab", { selected: true }).textContent).toBe("AST");
		expect(screen.getAllByRole("tab").map((tab) => tab.tabIndex)).toEqual([
			-1, 0, -1, -1,
		]);

		fireEvent.keyDown(tabs, { key: "End" });
		fireEvent.keyDown(tabs, { key: "Home" });

		expect(screen.getByRole("tab", { selected: true }).textContent).toBe(
			"Reports (1)",
		);
	});

	it("lints again and saves the config to the link when a rule is turned off", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult });

		fireEvent.click(screen.getByRole("tab", { name: "Config" }));
		fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
		fireEvent.click(
			screen.getByRole("checkbox", { name: "ts/debuggerStatements" }),
		);

		await waitFor(() => {
			expect(FakeWorker.latest.latestRequest.config.ts.rules).toEqual({
				debuggerStatements: false,
			});
		});
		await waitFor(async () => {
			expect(await decodePlaygroundHash(location.hash)).toMatchObject({
				config: { ts: { rules: { debuggerStatements: false } } },
			});
		});
	});

	it("marks the config view as customized and says when no rules are enabled", async () => {
		await renderPlayground();
		await respond({ "index.ts": { reports: [] } });

		expect(screen.getByText("No reports. Nice! 🎉")).toBeDefined();

		fireEvent.click(screen.getByRole("tab", { name: "Config" }));
		fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
		fireEvent.click(
			screen.getByRole("checkbox", { name: "ts/debuggerStatements" }),
		);
		await respond({ "index.ts": { reports: [] } });
		fireEvent.click(screen.getByRole("tab", { name: /^Reports/ }));

		expect(
			screen.getByRole("tab", { name: "Config (customized)" }),
		).toBeDefined();

		fireEvent.click(screen.getByRole("button", { name: "Open Config" }));

		expect(
			screen.getByRole("checkbox", { name: "ts/debuggerStatements" }),
		).toBeDefined();
	});

	it("keeps the config view's filter while another view is open", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult });

		fireEvent.click(screen.getByRole("tab", { name: "Config" }));
		fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
		fireEvent.change(screen.getByRole("searchbox", { name: "Filter rules" }), {
			target: { value: "debugger" },
		});
		fireEvent.click(screen.getByRole("tab", { name: /^Reports/ }));

		expect(screen.queryByRole("searchbox")).toBeNull();

		fireEvent.click(screen.getByRole("tab", { name: "Config" }));
		fireEvent.click(screen.getByRole("tab", { name: "Rules" }));

		expect(
			screen.getByRole<HTMLInputElement>("searchbox", { name: "Filter rules" })
				.value,
		).toBe("debugger");
	});

	it("opens the config for a report's rule", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult });

		fireEvent.click(
			screen.getByRole("button", { name: "Configure ts/debuggerStatements" }),
		);

		expect(
			screen.getByRole<HTMLInputElement>("searchbox", { name: "Filter rules" })
				.value,
		).toBe("ts/debuggerStatements");
		await waitFor(() => {
			expect(document.activeElement).toBe(
				screen.getByRole("checkbox", { name: "ts/debuggerStatements" }),
			);
		});
	});

	it("shows the config before the first lint finishes", async () => {
		await renderPlayground();

		fireEvent.click(screen.getByRole("tab", { name: "Config" }));
		fireEvent.click(screen.getByRole("tab", { name: "Rules" }));

		expect(
			screen.getByRole("checkbox", { name: "ts/debuggerStatements" }),
		).toBeDefined();
	});

	it("explains why a file with syntax errors has no AST", async () => {
		await renderPlayground();
		await respond({ "index.ts": { reports: [report] } });

		fireEvent.click(screen.getByRole("tab", { name: "AST" }));

		expect(
			screen.getByText("Fix the syntax errors in this file to see its AST."),
		).toBeDefined();
	});

	it("opens another file's code and reports when it is selected", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult, "users.ts": { reports: [] } });

		fireEvent.click(screen.getByText("users.ts"));

		expect(screen.getByLabelText("Contents of users.ts")).toBeDefined();
		expect(getStatus()).toBe("0 reports in users.ts");
	});

	it("opens a file when it is added, and another when it is deleted", async () => {
		await renderPlayground();
		const files = within(screen.getByRole("navigation", { name: "Files" }));

		fireEvent.click(files.getByRole("button", { name: "New file" }));
		const input = files.getByLabelText("New file name");
		fireEvent.change(input, { target: { value: "new.ts" } });
		fireEvent.blur(input);

		expect(screen.getByLabelText("Contents of new.ts")).toBeDefined();

		fireEvent.click(files.getByRole("button", { name: "Delete new.ts" }));

		expect(files.queryByText("new.ts")).toBeNull();
		expect(screen.getByLabelText("Contents of index.ts")).toBeDefined();
	});

	it("keeps the active file open when it is renamed", async () => {
		await renderPlayground();

		fireEvent.click(screen.getByRole("button", { name: "Rename index.ts" }));
		const input = screen.getByLabelText("Rename index.ts");
		fireEvent.change(input, { target: { value: "main.ts" } });
		fireEvent.blur(input);

		expect(screen.getByLabelText("Contents of main.ts")).toBeDefined();
	});

	it("loads the files and config of a link that's opened later", async () => {
		await renderPlayground();
		await respond({ "index.ts": indexResult });

		history.replaceState(
			undefined,
			"",
			await encodePlaygroundHash({
				activeFileName: "styles.css",
				config: {
					...defaultPlaygroundConfig,
					ts: { presets: [], rules: {} },
				},
				files: [{ code: "a {}\n", name: "styles.css" }],
			}),
		);
		act(() => {
			dispatchEvent(new Event("hashchange"));
		});

		expect(
			await screen.findByLabelText("Contents of styles.css"),
		).toBeDefined();
		expect(screen.getByRole("tab", { name: /^Config/ }).textContent).toContain(
			"(customized)",
		);
	});

	it("says it's linting while the active file has no result yet", async () => {
		await renderPlayground();
		await respond({});

		expect(screen.getByRole("tabpanel").textContent).toBe("Linting…");
	});

	it("shows a dismissible notice for an invalid link", async () => {
		history.replaceState(undefined, "", "#files=invalid");
		await renderPlayground();

		expect(screen.getByRole("alert").textContent).toContain(
			"This link's files couldn't be loaded.",
		);

		fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));

		expect(screen.queryByRole("alert")).toBeNull();
	});

	it.each([
		["Copied", (): Promise<void> => Promise.resolve()],
		["Copy failed", (): Promise<void> => Promise.reject(new Error("Denied"))],
	])("shows %j after trying to copy a link", async (label, write) => {
		vi.stubGlobal("ClipboardItem", vi.fn());
		vi.spyOn(navigator.clipboard, "write").mockImplementation(write);
		await renderPlayground();

		fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

		expect(await screen.findByRole("button", { name: label })).toBeDefined();
	});

	it("resizes panes with the keyboard and resets them", async () => {
		await renderPlayground();
		const separator = screen.getByRole("separator", { name: "Resize files" });
		const initialValue = separator.getAttribute("aria-valuenow");

		fireEvent.keyDown(separator, { key: "ArrowRight" });
		fireEvent.keyDown(separator, { key: "ArrowDown" });

		expect(Number(separator.getAttribute("aria-valuenow"))).toBeGreaterThan(
			Number(initialValue),
		);

		fireEvent.doubleClick(separator);

		expect(separator.getAttribute("aria-valuenow")).toBe(initialValue);
	});

	it("applies a report's fix to the file and lints it again", async () => {
		await renderPlayground();
		await respond({
			"index.ts": {
				...indexResult,
				fixedCode: "fixed();\n",
				reports: [{ ...report, fix: [{ begin: 0, end: 6, text: "values" }] }],
			},
		});

		fireEvent.click(screen.getByRole("button", { name: /^Fix for/ }));

		await waitFor(() => {
			expect(
				FakeWorker.latest.latestRequest.files[0].code.startsWith("values"),
			).toBe(true);
		});

		expect(
			screen
				.getByRole("button", { name: "Apply fixes" })
				.getAttribute("aria-disabled"),
		).toBe("true");
	});

	it("applies every fix in the file at once", async () => {
		await renderPlayground();
		await respond({
			"index.ts": {
				...indexResult,
				fixedCode: "fixed();\n",
				reports: [{ ...report, fix: [{ begin: 0, end: 6, text: "values" }] }],
			},
		});

		fireEvent.click(screen.getByRole("button", { name: "Apply fixes" }));

		await waitFor(() => {
			expect(FakeWorker.latest.latestRequest.files[0].code).toBe("fixed();\n");
		});
	});
});
