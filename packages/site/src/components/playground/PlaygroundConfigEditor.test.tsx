// @vitest-environment happy-dom
import {
	act,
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
				options: [
					{
						choices: ["all", "arrows"],
						default: "all",
						kind: "choice",
						name: "allow",
					},
				],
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

function getTab(name: string): HTMLElement {
	return screen.getByRole("tab", { name });
}

function renderEditor(
	config: PlaygroundConfig = defaultPlaygroundConfig,
	ruleId?: string,
	view = "Presets",
): Mock<(config: PlaygroundConfig) => void> {
	const onChange = vi.fn<(config: PlaygroundConfig) => void>();

	render(
		<PlaygroundConfigEditor
			config={config}
			onChange={onChange}
			plugins={plugins}
			ruleRequest={{ ruleId }}
		/>,
	);
	fireEvent.click(getTab(view));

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
				{ name: /^logicalStrict/ },
			),
		);

		expect(onChange.mock.calls[0][0].ts.presets).toEqual([
			"logical",
			"stylistic",
			"logicalStrict",
		]);
	});

	it("checks rules that are in an enabled preset or turned on individually", () => {
		renderEditor(
			{
				...defaultPlaygroundConfig,
				json: { presets: [], rules: { keyDuplicates: true } },
			},
			undefined,
			"Rules",
		);

		expect(getCheckbox("ts/debuggerStatements").checked).toBe(true);
		expect(getCheckbox("ts/emptyFunctions").checked).toBe(false);
		expect(getCheckbox("json/keyDuplicates").checked).toBe(true);
	});

	it("turns off a rule when it is unchecked", () => {
		const onChange = renderEditor(defaultPlaygroundConfig, undefined, "Rules");

		fireEvent.click(getCheckbox("ts/debuggerStatements"));

		expect(onChange.mock.calls[0][0].ts.rules).toEqual({
			debuggerStatements: false,
		});
	});

	it("renders a rule's description with code and a docs link", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");

		expect(screen.getByText("debugger").tagName).toBe("CODE");
		expect(
			screen
				.getByRole("link", { name: /ts\/debuggerStatements/ })
				.getAttribute("href"),
		).toBe("/rules/ts/debuggerstatements/");
	});

	it("filters rules by name and description", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");
		const filter = screen.getByRole("searchbox", { name: "Filter rules" });

		fireEvent.change(filter, { target: { value: "JSON/key" } });

		expect(screen.getAllByRole("listitem")).toHaveLength(1);
		expect(getCheckbox("json/keyDuplicates")).toBeDefined();
		expect(screen.getByRole("status").textContent).toBe("1 of 3 rules shown");

		fireEvent.change(filter, { target: { value: "empty functions" } });

		expect(getCheckbox("ts/emptyFunctions")).toBeDefined();

		fireEvent.change(filter, { target: { value: "nothing" } });

		expect(screen.getByText("No rules match.")).toBeDefined();

		fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

		expect(screen.getAllByRole("listitem")).toHaveLength(3);
		expect(document.activeElement).toBe(filter);
	});

	it("shows only a requested rule until the filter changes", () => {
		renderEditor(defaultPlaygroundConfig, "ts/emptyFunctions", "Rules");
		const filter = screen.getByRole<HTMLInputElement>("searchbox", {
			name: "Filter rules",
		});

		expect(filter.value).toBe("ts/emptyFunctions");
		expect(screen.getAllByRole("listitem")).toHaveLength(1);

		fireEvent.change(filter, { target: { value: "ts/" } });

		expect(screen.getAllByRole("listitem")).toHaveLength(2);
	});

	it("keeps a rule listed and focused when a change takes it out of the shown rules", () => {
		const onChange = vi.fn<(config: PlaygroundConfig) => void>();
		const { rerender } = render(
			<PlaygroundConfigEditor
				config={defaultPlaygroundConfig}
				onChange={onChange}
				plugins={plugins}
			/>,
		);
		fireEvent.click(getTab("Rules"));
		const rulesToShow = screen.getByRole("combobox", { name: "Rules to show" });

		fireEvent.change(rulesToShow, { target: { value: "enabled" } });
		fireEvent.click(getCheckbox("ts/debuggerStatements"));
		rerender(
			<PlaygroundConfigEditor
				config={onChange.mock.calls[0][0]}
				onChange={onChange}
				plugins={plugins}
			/>,
		);

		expect(getCheckbox("ts/debuggerStatements").checked).toBe(false);

		fireEvent.change(rulesToShow, { target: { value: "disabled" } });
		fireEvent.change(rulesToShow, { target: { value: "enabled" } });

		expect(
			screen.queryByRole("checkbox", { name: "ts/debuggerStatements" }),
		).toBeNull();
	});

	it("opens a closed plugin when the shown rules change", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");
		const heading = screen.getByRole("heading", { name: "TypeScript" });

		fireEvent.click(heading);
		fireEvent.change(screen.getByRole("combobox", { name: "Rules to show" }), {
			target: { value: "disabled" },
		});

		expect(
			screen.getByRole("heading", { name: "TypeScript" }).closest("details")
				?.open,
		).toBe(true);
	});

	it("shows only enabled, disabled, or overridden rules", () => {
		renderEditor(
			{
				...defaultPlaygroundConfig,
				ts: { presets: ["logical"], rules: { debuggerStatements: false } },
			},
			undefined,
			"Rules",
		);
		const rulesToShow = screen.getByRole("combobox", { name: "Rules to show" });

		expect(screen.getByRole("status").textContent).toBe("");

		fireEvent.change(rulesToShow, { target: { value: "enabled" } });

		expect(screen.getAllByRole("listitem")).toHaveLength(1);
		expect(getCheckbox("json/keyDuplicates")).toBeDefined();

		fireEvent.change(rulesToShow, { target: { value: "disabled" } });

		expect(screen.getAllByRole("listitem")).toHaveLength(2);

		fireEvent.change(rulesToShow, { target: { value: "overridden" } });

		expect(
			screen.getByRole("option", { name: "Overridden (1)" }),
		).toBeDefined();
		expect(screen.getAllByRole("listitem")).toHaveLength(1);
		expect(getCheckbox("ts/debuggerStatements")).toBeDefined();
	});

	it("counts the rules in each preset", () => {
		renderEditor();

		expect(
			screen.getByRole("checkbox", { name: "logicalStrict 2 rules" }),
		).toBeDefined();
		expect(
			within(screen.getByRole("group", { name: "JSON" })).getByRole(
				"checkbox",
				{ name: "logical 1 rule" },
			),
		).toBeDefined();
	});

	it("describes a rule by its presets, and by its own setting when it has one", () => {
		const onChange = renderEditor(
			{
				...defaultPlaygroundConfig,
				ts: { presets: ["logical"], rules: { debuggerStatements: false } },
			},
			undefined,
			"Rules",
		);

		expect(
			getCheckbox("ts/debuggerStatements").getAttribute("aria-describedby"),
		).toContain(screen.getByText(/Turned off here/).parentElement?.id);
		expect(screen.getByText("In logicalStrict")).toBeDefined();

		fireEvent.click(
			screen.getByRole("button", {
				name: "Use presets for ts/debuggerStatements",
			}),
		);

		expect(onChange.mock.calls[0][0].ts.rules).toEqual({});
		expect(document.activeElement).toBe(getCheckbox("ts/debuggerStatements"));
	});

	it("hides a plugin's rules when its heading is closed", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");
		const heading = screen.getByRole("heading", { name: "TypeScript" });

		fireEvent.click(heading);

		expect(heading.closest("details")?.open).toBe(false);
	});

	it("shows the config file for the config", () => {
		renderEditor(
			{
				...defaultPlaygroundConfig,
				ts: { presets: ["logical"], rules: { debuggerStatements: false } },
			},
			undefined,
			"flint.config.ts",
		);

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
		renderEditor(defaultPlaygroundConfig, undefined, "flint.config.ts");

		fireEvent.click(screen.getByRole("button", { name: "Copy config" }));

		expect(await screen.findByRole("button", { name: label })).toBeDefined();
		expect(writeText.mock.calls[0][0]).toContain("ts.presets.logical");
	});

	it("only resets a config that isn't the default one", () => {
		const onDefaultChange = renderEditor();
		const resetButton = screen.getByRole("button", { name: "Reset config" });

		fireEvent.click(resetButton);

		expect(resetButton.getAttribute("aria-disabled")).toBe("true");
		expect(onDefaultChange).not.toHaveBeenCalled();

		cleanup();
		const onChange = renderEditor({
			...defaultPlaygroundConfig,
			json: { presets: [], rules: {} },
		});
		fireEvent.click(screen.getByRole("button", { name: "Reset config" }));

		expect(onChange).toHaveBeenCalledWith(defaultPlaygroundConfig);
	});

	it("sets an option on an enabled rule, which then counts as overridden", () => {
		const config: PlaygroundConfig = {
			...defaultPlaygroundConfig,
			ts: { presets: ["logicalStrict"], rules: {} },
		};
		const onChange = renderEditor(config, undefined, "Rules");

		fireEvent.change(screen.getByRole("combobox", { name: "allow" }), {
			target: { value: "1" },
		});

		expect(onChange).toHaveBeenCalledWith({
			...config,
			ts: {
				presets: ["logicalStrict"],
				rules: { emptyFunctions: { allow: "arrows" } },
			},
		});
	});

	it("says when a rule has options set, and disables them while it's off", () => {
		renderEditor(
			{
				...defaultPlaygroundConfig,
				ts: { presets: [], rules: { emptyFunctions: { allow: "arrows" } } },
			},
			undefined,
			"Rules",
		);

		expect(screen.getByText("Options set here.")).toBeDefined();
		expect(screen.getByText("1 set")).toBeDefined();

		cleanup();
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");

		expect(
			screen.getByRole<HTMLFieldSetElement>("group", {
				name: "Options for ts/emptyFunctions",
			}).disabled,
		).toBe(true);
	});

	it("gives a rule its options back when it's turned off and on again", () => {
		const config: PlaygroundConfig = {
			...defaultPlaygroundConfig,
			ts: { presets: [], rules: { emptyFunctions: { allow: "arrows" } } },
		};
		const offConfig: PlaygroundConfig = {
			...config,
			ts: { presets: [], rules: {} },
		};
		const onChange = vi.fn();
		const { rerender } = render(
			<PlaygroundConfigEditor
				config={config}
				onChange={onChange}
				plugins={plugins}
			/>,
		);
		fireEvent.click(getTab("Rules"));

		fireEvent.click(getCheckbox("ts/emptyFunctions"));

		expect(onChange).toHaveBeenLastCalledWith(offConfig);

		rerender(
			<PlaygroundConfigEditor
				config={offConfig}
				onChange={onChange}
				plugins={plugins}
			/>,
		);
		fireEvent.click(getCheckbox("ts/emptyFunctions"));

		expect(onChange).toHaveBeenLastCalledWith(config);
	});
	it("opens on the presets, and moves between views with the arrow keys", () => {
		render(
			<PlaygroundConfigEditor
				config={defaultPlaygroundConfig}
				onChange={vi.fn()}
				plugins={plugins}
			/>,
		);
		const views = screen.getByRole("tablist", { name: "Config view" });

		expect(getTab("Presets").getAttribute("aria-selected")).toBe("true");
		expect(screen.getByRole("tabpanel", { name: "Presets" })).toBeDefined();

		fireEvent.keyDown(views, { key: "ArrowRight" });

		expect(document.activeElement).toBe(getTab("Rules"));
		expect(
			screen.getByRole("searchbox", { name: "Filter rules" }),
		).toBeDefined();

		fireEvent.keyDown(views, { key: "End" });

		expect(getTab("flint.config.ts").getAttribute("aria-selected")).toBe(
			"true",
		);

		fireEvent.keyDown(views, { key: "Home" });
		fireEvent.keyDown(views, { key: "ArrowLeft" });

		expect(getTab("flint.config.ts").getAttribute("aria-selected")).toBe(
			"true",
		);

		fireEvent.keyDown(views, { key: "a" });

		expect(getTab("flint.config.ts").getAttribute("aria-selected")).toBe(
			"true",
		);
	});

	it("opens the rules on a rule that's requested later", () => {
		const { rerender } = render(
			<PlaygroundConfigEditor
				config={defaultPlaygroundConfig}
				onChange={vi.fn()}
				plugins={plugins}
				ruleRequest={{}}
			/>,
		);

		rerender(
			<PlaygroundConfigEditor
				config={defaultPlaygroundConfig}
				onChange={vi.fn()}
				plugins={plugins}
				ruleRequest={{ ruleId: "json/keyDuplicates" }}
			/>,
		);

		expect(getTab("Rules").getAttribute("aria-selected")).toBe("true");
		expect(screen.getAllByRole("listitem")).toHaveLength(1);

		rerender(
			<PlaygroundConfigEditor
				config={defaultPlaygroundConfig}
				onChange={vi.fn()}
				plugins={plugins}
				ruleRequest={{}}
			/>,
		);

		expect(screen.getAllByRole("listitem")).toHaveLength(1);
	});

	it("opens a plugin's rules again from its heading", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");
		const heading = screen.getByRole("heading", { name: "JSON" });
		const details = heading.closest("details");

		fireEvent.click(heading);
		fireEvent.click(screen.getByRole("heading", { name: "TypeScript" }));
		fireEvent.click(heading);

		expect(details?.open).toBe(true);
		expect(
			screen.getByRole("heading", { name: "TypeScript" }).closest("details")
				?.open,
		).toBe(false);
	});

	it("scrolls back to the first rules when the filters are stuck over later ones", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");
		const views = screen.getByRole("tablist", { name: "Config view" });
		const scrollIntoView = vi.spyOn(views, "scrollIntoView");
		vi.spyOn(views, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, -200, 100, 30),
		);

		fireEvent.change(screen.getByRole("searchbox", { name: "Filter rules" }), {
			target: { value: "json" },
		});

		expect(scrollIntoView).toHaveBeenCalledOnce();
	});

	it("brings the filters to the top of a narrow window when they're focused", () => {
		vi.spyOn(globalThis, "matchMedia").mockReturnValue({
			matches: true,
		} as MediaQueryList);
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");
		const filter = screen.getByRole("searchbox", { name: "Filter rules" });
		const filters = filter.parentElement;
		if (!filters) {
			throw new Error("Expected the filter to be in a row of filters.");
		}

		const scrollIntoView = vi.spyOn(filters, "scrollIntoView");

		fireEvent.focus(filter);

		expect(scrollIntoView).toHaveBeenCalledOnce();
	});

	it("says when no rules are overridden", () => {
		renderEditor(defaultPlaygroundConfig, undefined, "Rules");

		fireEvent.change(screen.getByRole("combobox", { name: "Rules to show" }), {
			target: { value: "overridden" },
		});

		expect(screen.getByText("No rules are overridden.")).toBeDefined();
	});

	it("shows the copy button's label again after a while", async () => {
		vi.useFakeTimers();
		vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
		renderEditor(defaultPlaygroundConfig, undefined, "flint.config.ts");

		fireEvent.click(screen.getByRole("button", { name: "Copy config" }));
		await act(() => vi.advanceTimersByTimeAsync(0));

		expect(screen.getByRole("button", { name: "Copied" })).toBeDefined();

		await act(() => vi.advanceTimersByTimeAsync(2000));

		expect(screen.getByRole("button", { name: "Copy config" })).toBeDefined();

		vi.useRealTimers();
	});

	it("keeps a rule's options changes listed, and forgets its options when it uses presets", () => {
		const config: PlaygroundConfig = {
			...defaultPlaygroundConfig,
			ts: { presets: [], rules: { emptyFunctions: { allow: "arrows" } } },
		};
		const onChange = renderEditor(config, undefined, "Rules");

		fireEvent.change(screen.getByRole("combobox", { name: "Rules to show" }), {
			target: { value: "overridden" },
		});
		fireEvent.change(screen.getByRole("combobox", { name: "allow" }), {
			target: { value: "0" },
		});

		expect(onChange).toHaveBeenLastCalledWith({
			...config,
			ts: { presets: [], rules: { emptyFunctions: true } },
		});

		fireEvent.click(
			screen.getByRole("button", { name: "Use presets for ts/emptyFunctions" }),
		);

		expect(onChange).toHaveBeenLastCalledWith({
			...config,
			ts: { presets: [], rules: {} },
		});
	});
});
