import { isolateHistory } from "@codemirror/commands";
import {
	HighlightStyle,
	syntaxHighlighting,
	type LanguageSupport,
} from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorView, tooltips } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type {
	PlaygroundChange,
	PlaygroundRange,
	PlaygroundReport,
} from "~/playground/types.ts";
import { basicSetup } from "codemirror";
import { useEffect, useEffectEvent, useRef, useState, type JSX } from "react";

import { getPlaygroundChangeLabel } from "./getPlaygroundChangeLabel.ts";
import styles from "./PlaygroundEditor.module.css";
import { renderDiagnosticMessage } from "./renderDiagnosticMessage.ts";

/**
 * Changes for the editor to make, which its undo history then includes.
 */
export interface PlaygroundEdit {
	changes: PlaygroundChange[];

	/**
	 * Whether the cursor stays where it is, rather than moving to the first change.
	 */
	keepsSelection?: boolean;
}

export interface PlaygroundEditorProps {
	autoFocus: boolean;

	/**
	 * Whether reports' fixes and suggestions can be applied, which is while the reports are up to date.
	 */
	canChange: boolean;
	edit: PlaygroundEdit | undefined;
	editorSupport: () => LanguageSupport;
	fileName: string;
	initialCode: string;
	onChange: (code: string) => void;
	parserName: string;
	reports: PlaygroundReport[] | undefined;
	selection: PlaygroundRange | undefined;
}

const editorTheme = EditorView.theme({
	"&": {
		backgroundColor: "var(--sl-color-black)",
		color: "var(--sl-color-white)",
		fontSize: "var(--playground-code-size)",
		height: "100%",
	},
	"&.cm-focused": {
		outline: "none",
	},
	"&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
		{
			backgroundColor: "var(--sl-color-accent-low)",
		},
	".cm-activeLine, .cm-activeLineGutter": {
		backgroundColor:
			"color-mix(in srgb, var(--sl-color-gray-6) 60%, transparent)",
	},
	".cm-content": {
		caretColor: "var(--sl-color-accent-high)",
		fontFamily: "var(--__sl-font-mono)",
	},
	".cm-cursor": {
		borderLeftColor: "var(--sl-color-accent-high)",
	},
	".cm-diagnostic": {
		padding: "0.375rem 0.625rem",
	},
	".cm-diagnostic-error": {
		borderInlineStartColor: "var(--playground-color-error)",
	},
	".cm-diagnostic-warning": {
		borderInlineStartColor: "var(--playground-color-warning)",
	},
	".cm-diagnostic .cm-diagnosticAction": {
		backgroundColor: "transparent",
		border: "1px solid var(--sl-color-gray-4)",
		borderRadius: "0.25rem",
		color: "var(--sl-color-white)",
		cursor: "pointer",
		fontFamily: "var(--__sl-font)",
		fontSize: "var(--sl-text-xs)",
		marginBlockStart: "0.375rem",
		marginInline: "0 0.375rem",
		padding: "0.125rem 0.5rem",
	},
	".cm-diagnostic .cm-diagnosticAction:hover": {
		backgroundColor: "var(--sl-color-gray-5)",
		borderColor: "var(--sl-color-gray-3)",
	},
	".cm-foldGutter .cm-gutterElement > span": {
		display: "inline-block",
		fontSize: 0,
	},
	".cm-foldGutter .cm-gutterElement > span::before": {
		content: '"›"',
		display: "inline-block",
		fontSize: "var(--sl-text-code)",
		transform: "rotate(90deg)",
	},
	".cm-foldGutter .cm-gutterElement > span[title='Unfold line']::before": {
		transform: "none",
	},
	".cm-gutters": {
		backgroundColor: "var(--sl-color-gray-6)",
		borderInlineEnd: "1px solid var(--sl-color-hairline)",
		color: "var(--sl-color-gray-3)",
	},
	".cm-lint-marker-error": {
		background: "var(--playground-error-marker) center / contain no-repeat",
		content: "normal",
	},
	".cm-lint-marker-warning": {
		background: "var(--playground-warning-marker) center / contain no-repeat",
		content: "normal",
	},
	".cm-lintRange-error": {
		backgroundImage: "var(--playground-squiggle-error)",
	},
	".cm-lintRange-warning": {
		backgroundImage: "var(--playground-squiggle-warning)",
	},
	".cm-panel.cm-panel-lint ul:focus [aria-selected]": {
		backgroundColor: "var(--sl-color-accent-low)",
		color: "var(--sl-color-white)",
	},
	".cm-panel.cm-panel-lint ul [aria-selected]": {
		backgroundColor: "var(--sl-color-gray-5)",
	},
	".cm-panels": {
		backgroundColor: "var(--sl-color-gray-6)",
		color: "var(--sl-color-white)",
	},
	".cm-panels.cm-panels-bottom": {
		borderBlockStart: "1px solid var(--sl-color-hairline)",
	},
	".cm-playground-diagnostic-details": {
		color: "var(--sl-color-gray-2)",
		fontFamily: "var(--__sl-font-mono)",
		fontSize: "var(--sl-text-code-sm)",
		marginBlockStart: "0.25rem",
	},
	".cm-playground-diagnostic-details a": {
		color: "inherit",
	},
	".cm-playground-diagnostic-details a:hover": {
		color: "var(--sl-color-white)",
	},
	".cm-playground-diagnostic-source": {
		fontFamily: "var(--__sl-font)",
		fontWeight: "600",
	},
	".cm-scroller": {
		fontFamily: "var(--__sl-font-mono)",
	},
	".cm-tooltip": {
		backgroundColor: "var(--sl-color-gray-6)",
		border: "1px solid var(--sl-color-gray-5)",
		borderRadius: "0.1875rem",
		boxShadow: "0 0.5rem 1.5rem rgb(0 0 0 / 0.2)",
		color: "var(--sl-color-white)",
		overflow: "hidden",
	},
	".cm-tooltip code": {
		backgroundColor: "var(--sl-color-gray-5)",
		borderRadius: "0.25rem",
		fontFamily: "var(--__sl-font-mono)",
		fontSize: "var(--sl-text-code-sm)",
		padding: "0.0625rem 0.25rem",
	},
});

const highlightStyle = HighlightStyle.define([
	{
		color: "var(--playground-syntax-comment)",
		fontStyle: "italic",
		tag: tags.comment,
	},
	{
		color: "var(--playground-syntax-keyword)",
		tag: [tags.keyword, tags.operatorKeyword, tags.modifier],
	},
	{
		color: "var(--playground-syntax-string)",
		tag: [tags.string, tags.special(tags.string), tags.regexp],
	},
	{
		color: "var(--playground-syntax-literal)",
		tag: [tags.number, tags.bool, tags.null, tags.atom],
	},
	{
		color: "var(--playground-syntax-type)",
		tag: [
			tags.function(tags.variableName),
			tags.function(tags.propertyName),
			tags.typeName,
			tags.className,
		],
	},
]);

export function PlaygroundEditor({
	autoFocus,
	canChange,
	edit,
	editorSupport,
	fileName,
	initialCode,
	onChange,
	parserName,
	reports,
	selection,
}: PlaygroundEditorProps): JSX.Element {
	const containerRef = useRef<HTMLDivElement>(null);
	const [isReady, setIsReady] = useState(false);
	const handleChange = useEffectEvent(onChange);
	const viewRef = useRef<EditorView>(undefined);

	useEffect(() => {
		if (!containerRef.current) {
			return;
		}

		const view = new EditorView({
			doc: initialCode,
			extensions: [
				basicSetup,
				editorSupport(),
				lintGutter(),
				tooltips({
					// Keeps tooltips from rising behind the site header.
					tooltipSpace: (view) => ({
						bottom: innerHeight,
						left: 0,
						right: innerWidth,
						top: view.dom.getBoundingClientRect().top,
					}),
				}),
				editorTheme,
				syntaxHighlighting(highlightStyle),
				EditorView.contentAttributes.of({
					"aria-label": `Contents of ${fileName}`,
					tabindex: "0",
				}),
				EditorView.updateListener.of((update) => {
					if (update.docChanged) {
						handleChange(update.state.doc.toString());
					}
				}),
			],
			parent: containerRef.current,
		});

		viewRef.current = view;
		setIsReady(true);

		if (autoFocus) {
			view.focus();
		}

		return (): void => {
			view.destroy();
		};
	}, []);

	useEffect(() => {
		const view = viewRef.current;
		if (!view || !reports) {
			return;
		}

		const documentLength = view.state.doc.length;

		view.dispatch(
			setDiagnostics(
				view.state,
				reports.map((report) => ({
					actions: canChange
						? [
								...(report.fix ? [{ changes: report.fix, id: "Fix" }] : []),
								...(report.suggestions ?? []),
							].map(({ changes, id }) => ({
								apply: (view: EditorView): void => {
									applyChanges(view, changes);
								},
								name: getPlaygroundChangeLabel(id),
							}))
						: [],
					from: Math.min(report.begin, documentLength),
					message: report.message,
					renderMessage: () => renderDiagnosticMessage(report, parserName),
					severity: report.source === "language" ? "error" : "warning",
					to: Math.min(report.end, documentLength),
				})),
			),
		);
	}, [canChange, parserName, reports]);

	useEffect(() => {
		if (viewRef.current && edit) {
			applyChanges(viewRef.current, edit.changes, edit.keepsSelection);
		}
	}, [edit]);

	useEffect(() => {
		const view = viewRef.current;
		if (!view || !selection) {
			return;
		}

		const documentLength = view.state.doc.length;

		view.dispatch({
			scrollIntoView: true,
			selection: {
				anchor: Math.min(selection.begin, documentLength),
				head: Math.min(selection.end, documentLength),
			},
		});
		view.focus();
	}, [selection]);

	return (
		<div className={styles.editor} ref={containerRef}>
			{!isReady && <pre className={styles.fallback}>{initialCode}</pre>}
		</div>
	);
}

function applyChanges(
	view: EditorView,
	changes: PlaygroundChange[],
	keepsSelection = false,
): void {
	const documentLength = view.state.doc.length;
	if (changes.some((change) => change.end > documentLength)) {
		return;
	}

	view.dispatch({
		// Keeps typing straight after a change from being undone along with it.
		annotations: isolateHistory.of("full"),
		changes: changes.map((change) => ({
			from: change.begin,
			insert: change.text,
			to: change.end,
		})),
		...(!keepsSelection && {
			scrollIntoView: true,
			selection: {
				anchor: Math.min(...changes.map((change) => change.begin)),
			},
		}),
		userEvent: "input.fix",
	});
	view.focus();
}
