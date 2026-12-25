// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import { defaultPlaygroundConfig } from "~/playground/playgroundConfig.ts";
import type { PlaygroundConfig, PlaygroundPlugin } from "~/playground/types.ts";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";

import { PlaygroundConfigEditor } from "./PlaygroundConfigEditor.tsx";

const plugins: PlaygroundPlugin[] = [
	{
		id: "ts",
		name: "TypeScript",
		presets: ["logical", "logicalStrict", "stylistic"],
		rules: [
			{
				description: "Reports using `debugger` statements.",
				id: "debuggerStatements",
				presets: ["logical", "logicalStrict"],
			},
			{
				description: "Reports empty functions.",
				id: "emptyFunctions",
				presets: ["logicalStrict"],
			},
		],
	},
	{
		id: "json",
		name: "JSON",
		presets: ["logical"],
		rules: [
			{
				description: "Reports duplicate keys.",
				id: "keyDuplicates",
				presets: ["logical"],
			},
		],
	},
];

function getCheckbox(name: string): HTMLInputElement {
	return screen.getByRole("checkbox", { name });
}

function renderEditor(
	config: PlaygroundConfig = defaultPlaygroundConfig,
): Mock<(config: PlaygroundConfig) => void> {
	const onChange = vi.fn<(config: PlaygroundConfig) => void>();

	render(
		<PlaygroundConfigEditor
			config={config}
			onChange={onChange}
			plugins={plugins}
		/>,
	);

	return onChange;
}

describe(PlaygroundConfigEditor, () => {
	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	it("checks the enabled presets of each plugin", () => {
		renderEditor();
		const presets = within(screen.getByRole("group", { name: "TypeScript" }));

		expect(
			presets
				.getAllByRole<HTMLInputElement>("checkbox")
				.map((checkbox) => checkbox.checked),
		).toEqual([true, false, true]);
	});

	it("enables a preset when it is checked", () => {
		const onChange = renderEditor();

		fireEvent.click(
			within(screen.getByRole("group", { name: "TypeScript" })).getByRole(
				"checkbox",
				{ name: "logicalStrict" },
			),
		);

		expect(onChange.mock.calls[0][0].ts.presets).toEqual([
			"logical",
			"stylistic",
			"logicalStrict",
		]);
	});

	it("checks rules that are in an enabled preset or turned on individually", () => {
		renderEditor({
			...defaultPlaygroundConfig,
			json: { presets: [], rules: { keyDuplicates: true } },
		});

		expect(getCheckbox("ts/debuggerStatements").checked).toBe(true);
		expect(getCheckbox("ts/emptyFunctions").checked).toBe(false);
		expect(getCheckbox("json/keyDuplicates").checked).toBe(true);
	});

	it("turns off a rule when it is unchecked", () => {
		const onChange = renderEditor();

		fireEvent.click(getCheckbox("ts/debuggerStatements"));

		expect(onChange.mock.calls[0][0].ts.rules).toEqual({
			debuggerStatements: false,
		});
	});

	it("renders a rule's description with code and a docs link", () => {
		renderEditor();

		expect(screen.getByText("debugger").tagName).toBe("CODE");
		expect(
			screen
				.getByRole("link", { name: /ts\/debuggerStatements/ })
				.getAttribute("href"),
		).toBe("/rules/ts/debuggerstatements/");
	});

	it("filters rules by name and description", () => {
		renderEditor();
		const filter = screen.getByRole("searchbox", { name: "Filter rules" });

		fireEvent.change(filter, { target: { value: "JSON/key" } });

		expect(screen.getAllByRole("listitem")).toHaveLength(1);
		expect(getCheckbox("json/keyDuplicates")).toBeDefined();
		expect(screen.getByRole("status").textContent).toBe("1 of 3 rules");

		fireEvent.change(filter, { target: { value: "empty functions" } });

		expect(getCheckbox("ts/emptyFunctions")).toBeDefined();

		fireEvent.change(filter, { target: { value: "nothing" } });

		expect(screen.getByText("No rules match that filter.")).toBeDefined();
	});

	it("shows the config file for the config", () => {
		renderEditor({
			...defaultPlaygroundConfig,
			ts: { presets: ["logical"], rules: { debuggerStatements: false } },
		});

		expect(screen.getByText(/defineConfig\(/).textContent).toContain(
			"debuggerStatements: false,",
		);
	});

	it.each([
		["Copied", (): Promise<void> => Promise.resolve()],
		["Copy failed", (): Promise<void> => Promise.reject(new Error("Denied"))],
	])("shows %j after trying to copy the config file", async (label, write) => {
		const writeText = vi
			.spyOn(navigator.clipboard, "writeText")
			.mockImplementation(write);
		renderEditor();

		fireEvent.click(screen.getByRole("button", { name: "Copy config" }));

		expect(await screen.findByRole("button", { name: label })).toBeDefined();
		expect(writeText.mock.calls[0][0]).toContain("ts.presets.logical");
	});

	it("only allows resetting a config that isn't the default one", () => {
		renderEditor();

		expect(
			screen.getByRole<HTMLButtonElement>("button", { name: "Reset config" })
				.disabled,
		).toBe(true);

		cleanup();
		const onChange = renderEditor({
			...defaultPlaygroundConfig,
			json: { presets: [], rules: {} },
		});
		fireEvent.click(screen.getByRole("button", { name: "Reset config" }));

		expect(onChange).toHaveBeenCalledWith(defaultPlaygroundConfig);
	});
});
