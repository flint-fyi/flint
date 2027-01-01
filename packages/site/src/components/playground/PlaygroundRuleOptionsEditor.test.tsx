// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type {
	PlaygroundRuleOption,
	PlaygroundRuleOptions,
} from "~/playground/types.ts";
import { useState, type JSX } from "react";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";

import { PlaygroundRuleOptionsEditor } from "./PlaygroundRuleOptionsEditor.tsx";

const options: PlaygroundRuleOption[] = [
	{
		default: false,
		description: "Whether to allow `any`.",
		kind: "boolean",
		name: "allowAny",
	},
	{ default: 10, kind: "number", name: "limit" },
	{ default: [], kind: "strings", name: "names" },
	{ kind: "strings", name: "plain" },
	{ kind: "json", name: "shape" },
	{
		choices: [true, false, "some"],
		default: false,
		kind: "choice",
		name: "style",
	},
];

function renderOptions(
	values: Record<string, unknown> = {},
	isEnabled = true,
): Mock {
	const onChange = vi.fn();
	render(
		<PlaygroundRuleOptionsEditor
			isEnabled={isEnabled}
			onChange={onChange}
			options={options}
			ruleName="ts/example"
			values={values}
		/>,
	);

	return onChange;
}

function renderStateful(initialValues: PlaygroundRuleOptions = {}): void {
	render(<StatefulOptions initialValues={initialValues} />);
}

function StatefulOptions({
	initialValues,
}: {
	initialValues: PlaygroundRuleOptions;
}): JSX.Element {
	const [values, setValues] = useState(initialValues);

	return (
		<>
			<PlaygroundRuleOptionsEditor
				isEnabled
				onChange={(option, value) => {
					setValues(
						Object.fromEntries(
							Object.entries({ ...values, [option.name]: value }).filter(
								([, entry]) => entry !== undefined,
							),
						),
					);
				}}
				options={options}
				ruleName="ts/example"
				values={values}
			/>
			<output data-testid="values">{JSON.stringify(values)}</output>
		</>
	);
}

describe(PlaygroundRuleOptionsEditor, () => {
	afterEach(cleanup);

	it("shows each option with its default, and how many are set", () => {
		renderOptions({ limit: 3 });

		expect(screen.getByText("1 set")).toBeDefined();
		expect(
			screen.getByRole<HTMLInputElement>("checkbox", { name: "allowAny" })
				.checked,
		).toBe(false);
		expect(
			screen.getByRole<HTMLInputElement>("spinbutton", { name: "limit" }).value,
		).toBe("3");
		expect(
			screen.getByRole<HTMLSelectElement>("combobox", { name: "style" })
				.selectedOptions[0].textContent,
		).toBe("false");
		expect(
			screen
				.getByRole("checkbox", { name: "allowAny" })
				.getAttribute("aria-describedby"),
		).toBe(screen.getByText("Whether to allow", { exact: false }).id);
	});

	it("changes boolean, number, and choice options", () => {
		const onChange = renderOptions();

		fireEvent.click(screen.getByRole("checkbox", { name: "allowAny" }));
		fireEvent.change(screen.getByRole("spinbutton", { name: "limit" }), {
			target: { value: "4" },
		});
		fireEvent.change(screen.getByRole("combobox", { name: "style" }), {
			target: { value: "2" },
		});

		expect(onChange.mock.calls).toEqual([
			[options[0], true],
			[options[1], 4],
			[options[5], "some"],
		]);
	});

	it("reads a list of strings separated by commas, keeping what was typed", () => {
		renderStateful();
		const input = screen.getByRole<HTMLInputElement>("textbox", {
			name: "names",
		});

		fireEvent.change(input, { target: { value: "first, second," } });

		expect(screen.getByTestId("values").textContent).toBe(
			'{"names":["first","second"]}',
		);
		expect(input.value).toBe("first, second,");
	});

	it("leaves out a list without a default when its text is cleared", () => {
		renderStateful({ plain: ["first"] });

		fireEvent.change(screen.getByRole("textbox", { name: "plain" }), {
			target: { value: "" },
		});

		expect(screen.getByTestId("values").textContent).toBe("{}");
	});

	it("edits a list as JSON when commas couldn't separate its strings", () => {
		renderStateful({ names: ["first,second"] });

		expect(
			screen.getByRole<HTMLInputElement>("textbox", { name: "names" }).value,
		).toBe('["first,second"]');
	});

	it("keeps a number being typed after its field is cleared", () => {
		renderStateful();
		const input = screen.getByRole<HTMLInputElement>("spinbutton", {
			name: "limit",
		});

		fireEvent.change(input, { target: { value: "" } });

		expect(input.value).toBe("");

		fireEvent.change(input, { target: { value: "3" } });

		expect(input.value).toBe("3");
		expect(screen.getByTestId("values").textContent).toBe('{"limit":3}');
	});

	it("drops invalid text when the value changes elsewhere", () => {
		const { rerender } = render(
			<PlaygroundRuleOptionsEditor
				isEnabled
				onChange={vi.fn()}
				options={options}
				ruleName="ts/example"
				values={{ shape: { deep: true } }}
			/>,
		);

		fireEvent.change(screen.getByRole("textbox", { name: "shape" }), {
			target: { value: "{" },
		});
		rerender(
			<PlaygroundRuleOptionsEditor
				isEnabled
				onChange={vi.fn()}
				options={options}
				ruleName="ts/example"
				values={{}}
			/>,
		);

		expect(
			screen.getByRole<HTMLInputElement>("textbox", { name: "shape" }).value,
		).toBe("");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("reads JSON, and says when it isn't valid yet", () => {
		const onChange = renderOptions();
		const input = screen.getByRole("textbox", { name: "shape" });

		fireEvent.change(input, { target: { value: '{ "deep": ' } });

		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole("alert").textContent).toBe(
			"This isn't valid JSON yet.",
		);

		fireEvent.change(input, { target: { value: '{ "deep": true }' } });

		expect(onChange.mock.calls).toEqual([[options[4], { deep: true }]]);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("ties the JSON error to its field, and drops invalid text when the field is left", () => {
		renderOptions();
		const input = screen.getByRole<HTMLInputElement>("textbox", {
			name: "shape",
		});
		const valid = input.value;

		fireEvent.change(input, { target: { value: "{" } });

		expect(input.getAttribute("aria-describedby")).toContain(
			screen.getByRole("alert").id,
		);

		fireEvent.blur(input);

		expect(input.value).toBe(valid);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("shows a value that changed elsewhere, such as when the config is reset", () => {
		const { rerender } = render(
			<PlaygroundRuleOptionsEditor
				isEnabled
				onChange={vi.fn()}
				options={options}
				ruleName="ts/example"
				values={{ names: ["first"] }}
			/>,
		);
		rerender(
			<PlaygroundRuleOptionsEditor
				isEnabled
				onChange={vi.fn()}
				options={options}
				ruleName="ts/example"
				values={{}}
			/>,
		);

		expect(
			screen.getByRole<HTMLInputElement>("textbox", { name: "names" }).value,
		).toBe("");
	});

	it("disables the options of a rule that's off", () => {
		renderOptions({}, false);

		expect(
			screen.getByRole<HTMLFieldSetElement>("group", {
				name: "Options for ts/example",
			}).disabled,
		).toBe(true);
		expect(
			screen.getByText("Turn this rule on to set its options."),
		).toBeDefined();
	});
});
