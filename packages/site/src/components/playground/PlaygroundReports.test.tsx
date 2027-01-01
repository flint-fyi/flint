// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PlaygroundReport } from "~/playground/types.ts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PlaygroundReports } from "./PlaygroundReports.tsx";

const flintReport: PlaygroundReport = {
	begin: 10,
	column: 4,
	end: 15,
	id: "ts/debuggerStatements",
	line: 1,
	message: "Remove this `debugger` statement.",
	source: "flint",
	url: "https://flint.fyi/rules/ts/debuggerstatements/",
};
const languageReport: PlaygroundReport = {
	begin: 0,
	column: 0,
	end: 5,
	id: "TS2322",
	line: 0,
	message: "Type '`a`' is not assignable to type '`b`'.",
	source: "language",
};

describe(PlaygroundReports, () => {
	afterEach(cleanup);

	it("renders a message when there are no reports", () => {
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={vi.fn()}
				onFixAll={undefined}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[]}
			/>,
		);

		expect(screen.getByText("No reports. Nice! 🎉")).toBeDefined();
	});

	it("offers the config when no rules are enabled for the file", () => {
		const onConfigure = vi.fn();
		render(
			<PlaygroundReports
				hasEnabledRules={false}
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={onConfigure}
				onFixAll={undefined}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[]}
			/>,
		);

		expect(
			screen.getByText("No rules are enabled for this file."),
		).toBeDefined();
		expect(screen.queryByText("No reports. Nice! 🎉")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Open Config" }));

		expect(onConfigure.mock.calls).toEqual([[]]);
	});

	it("configures a Flint report's rule, but not a language report", () => {
		const onConfigure = vi.fn();
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={onConfigure}
				onFixAll={undefined}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[flintReport, languageReport]}
			/>,
		);

		fireEvent.click(
			screen.getByRole("button", { name: "Configure ts/debuggerStatements" }),
		);

		expect(onConfigure.mock.calls).toEqual([["ts/debuggerStatements"]]);
		expect(screen.getAllByRole("button", { name: /^Configure/ })).toHaveLength(
			1,
		);
	});

	it("renders code and a docs link for a Flint report", () => {
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={vi.fn()}
				onFixAll={undefined}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[flintReport]}
			/>,
		);

		expect(screen.getByText("debugger").tagName).toBe("CODE");
		expect(screen.getByText("Flint")).toBeDefined();
		expect(screen.getByRole("link").getAttribute("href")).toBe(flintReport.url);
	});

	it("renders a language report's message as is, with the parser's name", () => {
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={vi.fn()}
				onFixAll={undefined}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[languageReport]}
			/>,
		);

		expect(screen.getByText(languageReport.message)).toBeDefined();
		expect(screen.getByText("TypeScript")).toBeDefined();
		expect(screen.queryByRole("link")).toBeNull();
	});

	it("selects a report's range when its location is clicked", () => {
		const onSelect = vi.fn();
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={vi.fn()}
				onFixAll={undefined}
				onSelect={onSelect}
				parserName="TypeScript"
				reports={[flintReport]}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /^2:5/ }));

		expect(onSelect.mock.calls).toEqual([[{ begin: 10, end: 15 }]]);
	});

	it("applies a report's fix and suggestions", () => {
		const onChange = vi.fn();
		const fix = [{ begin: 10, end: 15, text: "" }];
		const changes = [{ begin: 10, end: 16, text: "" }];
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={onChange}
				onConfigure={vi.fn()}
				onFixAll={undefined}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[
					{
						...flintReport,
						fix,
						suggestions: [{ changes, id: "removeDebugger" }],
					},
				]}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /^Fix for/ }));
		fireEvent.click(screen.getByRole("button", { name: /^Remove debugger/ }));

		expect(onChange.mock.calls).toEqual([[fix], [changes]]);
	});

	it("applies every fix at once", () => {
		const onFixAll = vi.fn();
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated={false}
				onChange={vi.fn()}
				onConfigure={vi.fn()}
				onFixAll={onFixAll}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[
					{ ...flintReport, fix: [{ begin: 10, end: 15, text: "" }] },
					languageReport,
				]}
			/>,
		);

		expect(screen.getByText("1 of 2 reports has a fix.")).toBeDefined();

		fireEvent.click(screen.getByRole("button", { name: "Apply fixes" }));

		expect(onFixAll).toHaveBeenCalledOnce();
	});

	it("doesn't apply changes from outdated reports", () => {
		const onChange = vi.fn();
		const onFixAll = vi.fn();
		render(
			<PlaygroundReports
				hasEnabledRules
				isOutdated
				onChange={onChange}
				onConfigure={vi.fn()}
				onFixAll={onFixAll}
				onSelect={vi.fn()}
				parserName="TypeScript"
				reports={[{ ...flintReport, fix: [{ begin: 10, end: 15, text: "" }] }]}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /^Fix for/ }));
		fireEvent.click(screen.getByRole("button", { name: "Apply fixes" }));

		expect(onChange).not.toHaveBeenCalled();
		expect(onFixAll).not.toHaveBeenCalled();
	});
});
