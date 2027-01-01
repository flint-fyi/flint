// @vitest-environment happy-dom
import { undo } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { forEachDiagnostic } from "@codemirror/lint";
import { EditorView } from "@codemirror/view";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { PlaygroundReport } from "~/playground/types.ts";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
	PlaygroundEditor,
	type PlaygroundEditorProps,
} from "./PlaygroundEditor.tsx";

const defaultProps: PlaygroundEditorProps = {
	autoFocus: false,
	canChange: true,
	edit: undefined,
	editorSupport: json,
	fileName: "data.json",
	initialCode: '{ "a": 1 }',
	onChange: vi.fn(),
	parserName: "JSON",
	reports: undefined,
	selection: undefined,
};
const report: PlaygroundReport = {
	begin: 2,
	column: 2,
	end: 5,
	id: "json/keyDuplicates",
	line: 0,
	message: "Duplicate key.",
	source: "flint",
};

function getView(): EditorView {
	const view = EditorView.findFromDOM(
		screen.getByLabelText("Contents of data.json"),
	);
	if (!view) {
		throw new Error("Expected an editor to be rendered.");
	}

	return view;
}

describe(PlaygroundEditor, () => {
	afterEach(cleanup);

	it("creates an editor with the initial code", () => {
		render(<PlaygroundEditor {...defaultProps} />);

		const view = getView();

		expect(view.state.doc.toString()).toBe(defaultProps.initialCode);
		expect(view.hasFocus).toBe(false);
	});

	it("focuses the editor when autoFocus is true", () => {
		render(<PlaygroundEditor {...defaultProps} autoFocus />);

		expect(document.activeElement).toBe(getView().contentDOM);
	});

	it("calls the latest onChange when the code changes", () => {
		const onChange = vi.fn();
		const { rerender } = render(<PlaygroundEditor {...defaultProps} />);
		rerender(<PlaygroundEditor {...defaultProps} onChange={onChange} />);

		act(() => {
			getView().dispatch({ changes: { from: 0, insert: "[]", to: 10 } });
		});

		expect(onChange.mock.calls).toEqual([["[]"]]);
		expect(defaultProps.onChange).not.toHaveBeenCalled();
	});

	it("shows reports as diagnostics within the code", () => {
		const { rerender } = render(<PlaygroundEditor {...defaultProps} />);
		rerender(
			<PlaygroundEditor
				{...defaultProps}
				reports={[report, { ...report, end: 100, source: "language" }]}
			/>,
		);

		const diagnostics: [string, number, number][] = [];
		forEachDiagnostic(getView().state, ({ severity }, from, to) => {
			diagnostics.push([severity, from, to]);
		});

		expect(diagnostics).toEqual([
			["warning", 2, 5],
			["error", 2, 10],
		]);
	});

	it("selects and focuses a range within the code", () => {
		const { rerender } = render(<PlaygroundEditor {...defaultProps} />);
		rerender(
			<PlaygroundEditor {...defaultProps} selection={{ begin: 2, end: 100 }} />,
		);

		const view = getView();

		expect(view.state.selection.main.toJSON()).toEqual({ anchor: 2, head: 10 });
		expect(document.activeElement).toBe(view.contentDOM);
	});

	it("makes requested changes and puts the cursor at the first one", () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<PlaygroundEditor {...defaultProps} onChange={onChange} />,
		);
		rerender(
			<PlaygroundEditor
				{...defaultProps}
				edit={{
					changes: [
						{ begin: 7, end: 8, text: "2" },
						{ begin: 2, end: 5, text: '"b"' },
					],
				}}
				onChange={onChange}
			/>,
		);

		const view = getView();

		expect(onChange.mock.calls).toEqual([['{ "b": 2 }']]);
		expect(view.state.selection.main.toJSON()).toEqual({ anchor: 2, head: 2 });
		expect(document.activeElement).toBe(view.contentDOM);
	});

	it("ignores changes past the end of the code", () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<PlaygroundEditor {...defaultProps} onChange={onChange} />,
		);
		rerender(
			<PlaygroundEditor
				{...defaultProps}
				edit={{ changes: [{ begin: 2, end: 100, text: "" }] }}
				onChange={onChange}
			/>,
		);

		expect(onChange).not.toHaveBeenCalled();
	});

	it("offers a report's fix and suggestions as diagnostic actions while it can change", () => {
		const fixable: PlaygroundReport = {
			...report,
			fix: [{ begin: 2, end: 5, text: '"b"' }],
			suggestions: [
				{ changes: [{ begin: 0, end: 10, text: "{}" }], id: "removeKey" },
			],
		};
		const { rerender } = render(<PlaygroundEditor {...defaultProps} />);
		rerender(<PlaygroundEditor {...defaultProps} reports={[fixable]} />);

		const names: string[][] = [];
		forEachDiagnostic(getView().state, ({ actions = [] }) => {
			names.push(actions.map((action) => action.name));
		});

		rerender(
			<PlaygroundEditor
				{...defaultProps}
				canChange={false}
				reports={[fixable]}
			/>,
		);
		forEachDiagnostic(getView().state, ({ actions = [] }) => {
			names.push(actions.map((action) => action.name));
		});

		expect(names).toEqual([["Fix", "Remove key"], []]);
	});

	it("applies a suggestion from its diagnostic action, which undo then reverts", () => {
		const { rerender } = render(<PlaygroundEditor {...defaultProps} />);
		rerender(
			<PlaygroundEditor
				{...defaultProps}
				reports={[
					{
						...report,
						suggestions: [
							{ changes: [{ begin: 0, end: 10, text: "{}" }], id: "removeKey" },
						],
					},
				]}
			/>,
		);

		const view = getView();

		forEachDiagnostic(view.state, ({ actions = [] }, from, to) => {
			act(() => {
				actions[0]?.apply(view, from, to);
			});
		});

		expect(view.state.doc.toString()).toBe("{}");

		act(() => {
			undo(view);
		});

		expect(view.state.doc.toString()).toBe(defaultProps.initialCode);
	});

	it("leaves the cursor where it is for an edit that keeps the selection", () => {
		const { rerender } = render(<PlaygroundEditor {...defaultProps} />);
		const view = getView();

		act(() => {
			view.dispatch({ selection: { anchor: 9 } });
		});
		rerender(
			<PlaygroundEditor
				{...defaultProps}
				edit={{
					changes: [{ begin: 2, end: 5, text: '"key"' }],
					keepsSelection: true,
				}}
			/>,
		);

		expect(view.state.doc.toString()).toBe('{ "key": 1 }');
		expect(view.state.selection.main.head).toBe(11);
	});
});
