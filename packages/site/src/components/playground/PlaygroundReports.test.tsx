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
				onConfigure={vi.fn()}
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
				onConfigure={onConfigure}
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
				onConfigure={onConfigure}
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
				onConfigure={vi.fn()}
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
				onConfigure={vi.fn()}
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
				onConfigure={vi.fn()}
				onSelect={onSelect}
				parserName="TypeScript"
				reports={[flintReport]}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /^2:5/ }));

		expect(onSelect.mock.calls).toEqual([[{ begin: 10, end: 15 }]]);
	});
});
