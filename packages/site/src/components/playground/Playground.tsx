import { getPlaygroundCodeChange } from "~/playground/getPlaygroundCodeChange.ts";
import { getPlaygroundFilePluginIds } from "~/playground/getPlaygroundFilePluginIds.ts";
import { getPlaygroundParser } from "~/playground/getPlaygroundParser.ts";
import { initialFiles } from "~/playground/initialFiles.ts";
import {
	defaultPlaygroundConfig,
	isDefaultPlaygroundConfig,
	isPlaygroundRuleEnabled,
} from "~/playground/playgroundConfig.ts";
import type {
	PlaygroundFileResult,
	PlaygroundPlugin,
	PlaygroundRange,
} from "~/playground/types.ts";
import {
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	type JSX,
} from "react";

import { getPlaygroundFileType, playgroundParserNames } from "./fileTypes.ts";
import styles from "./Playground.module.css";
import { PlaygroundAst } from "./PlaygroundAst.tsx";
import {
	PlaygroundConfigEditor,
	type PlaygroundRuleRequest,
} from "./PlaygroundConfigEditor.tsx";
import { PlaygroundEditor, type PlaygroundEdit } from "./PlaygroundEditor.tsx";
import { PlaygroundFiles } from "./PlaygroundFiles.tsx";
import type { PlaygroundIcons } from "./PlaygroundIcons.ts";
import { PlaygroundReports } from "./PlaygroundReports.tsx";
import { PlaygroundSeparator } from "./PlaygroundSeparator.tsx";
import { usePlaygroundHash } from "./usePlaygroundHash.ts";
import { usePlaygroundLayout } from "./usePlaygroundLayout.ts";
import { usePlaygroundResponse } from "./usePlaygroundResponse.ts";

export interface PlaygroundProps extends PlaygroundIcons {
	plugins: PlaygroundPlugin[];
}

type PlaygroundView = "ast" | "astJson" | "config" | "reports";

const copiedDuration = 2000;
const initialActiveFileName = "index.ts";

const views: [PlaygroundView, string][] = [
	["reports", "Reports"],
	["ast", "AST"],
	["astJson", "AST JSON"],
	["config", "Config"],
];

export function Playground({
	plugins,
	...icons
}: PlaygroundProps): JSX.Element {
	const [config, setConfig] = useState(defaultPlaygroundConfig);
	const [configRequest, setConfigRequest] = useState<PlaygroundRuleRequest>();
	const [files, setFiles] = useState(initialFiles);
	const [activeFileName, setActiveFileName] = useState(initialActiveFileName);
	const [copyStatus, setCopyStatus] = useState<"copied" | "failed">();
	const [edit, setEdit] = useState<PlaygroundEdit>();
	const [hasSelectedFile, setHasSelectedFile] = useState(false);
	const [selection, setSelection] = useState<PlaygroundRange>();
	const [view, setView] = useState<PlaygroundView>("reports");
	const { isPending, response } = usePlaygroundResponse(files, config);
	const editorRef = useRef<HTMLElement>(null);
	const outputId = useId();
	const outputRef = useRef<HTMLElement>(null);
	const outputScrollRef = useRef<HTMLDivElement>(null);
	const configScrollTop = useRef(0);
	const layout = usePlaygroundLayout(editorRef, outputRef);

	useEffect(() => {
		if (!copyStatus) {
			return;
		}

		const timeout = setTimeout(() => {
			setCopyStatus(undefined);
		}, copiedDuration);

		return (): void => {
			clearTimeout(timeout);
		};
	}, [copyStatus]);

	useLayoutEffect(() => {
		if (outputScrollRef.current) {
			outputScrollRef.current.scrollTop =
				view === "config" ? configScrollTop.current : 0;
		}
	}, [view]);

	useEffect(() => {
		const checkbox =
			configRequest?.ruleId &&
			outputScrollRef.current?.querySelector<HTMLElement>(
				`[data-rule="${CSS.escape(configRequest.ruleId)}"]`,
			);
		if (!checkbox) {
			return;
		}

		checkbox.focus({ focusVisible: true });
		checkbox.closest("li")?.scrollIntoView({ block: "center" });
	}, [configRequest]);

	const hash = usePlaygroundHash(
		{ activeFileName, config, files },
		files === initialFiles &&
			activeFileName === initialActiveFileName &&
			isDefaultPlaygroundConfig(config),
		(state) => {
			setConfig(state.config);
			setFiles(state.files);
			setActiveFileName(state.activeFileName);
			setEdit(undefined);
			setSelection(undefined);
		},
	);
	const activeFile = files.find((file) => file.name === activeFileName);
	const activeParser = activeFile && getPlaygroundParser(activeFile.name);
	const activeFileType = activeFile && getPlaygroundFileType(activeFile.name);
	const fileResults: Partial<Record<string, PlaygroundFileResult>> =
		response?.kind === "success" ? response.files : {};
	const activeResult = fileResults[activeFileName];
	const reports = activeResult?.reports;

	function changeView(newView: PlaygroundView): void {
		if (view === "config" && outputScrollRef.current) {
			configScrollTop.current = outputScrollRef.current.scrollTop;
		}

		if (newView === "config") {
			setConfigRequest(configRequest ?? {});
		}

		setView(newView);
	}

	/**
	 * Opens the config view, showing only a rule if one is given.
	 */
	function configure(ruleId?: string): void {
		changeView("config");

		if (!ruleId) {
			document.getElementById(`${outputId}-config`)?.focus();
			return;
		}

		configScrollTop.current = 0;
		setConfigRequest({ ruleId });
	}

	function selectFile(fileName: string): void {
		setActiveFileName(fileName);
		setEdit(undefined);
		setHasSelectedFile(true);
		setSelection(undefined);
	}

	function renderOutput(): JSX.Element {
		if (!response) {
			return <p className={styles.status}>Loading Flint…</p>;
		}

		if (response.kind === "failure") {
			return (
				<p className={styles.status} role="alert">
					Flint failed to lint these files: {response.error}
				</p>
			);
		}

		if (!activeResult || !activeParser) {
			return <p className={styles.status}>Linting…</p>;
		}

		if (view === "reports") {
			return (
				<PlaygroundReports
					hasEnabledRules={plugins.some(
						(plugin) =>
							getPlaygroundFilePluginIds(activeFileName).includes(plugin.id) &&
							plugin.rules.some((rule) =>
								isPlaygroundRuleEnabled(config[plugin.id], rule),
							),
					)}
					isOutdated={isPending}
					onChange={(changes) => {
						setEdit({ changes });
					}}
					onConfigure={configure}
					onFixAll={
						activeResult.fixedCode === undefined
							? undefined
							: (): void => {
									setEdit({
										changes: [
											getPlaygroundCodeChange(
												activeFile.code,
												activeResult.fixedCode ?? activeFile.code,
											),
										],
										keepsSelection: true,
									});
								}
					}
					onSelect={setSelection}
					parserName={playgroundParserNames[activeParser]}
					reports={activeResult.reports}
				/>
			);
		}

		if (!activeResult.ast) {
			return (
				<p className={styles.status}>
					Fix the syntax errors in this file to see its AST.
				</p>
			);
		}

		return view === "ast" ? (
			<PlaygroundAst ast={activeResult.ast} onSelect={setSelection} />
		) : (
			<pre className={styles.json}>
				{JSON.stringify(activeResult.ast, undefined, 2)}
			</pre>
		);
	}

	return (
		<div className={styles.playground} style={layout.style}>
			<nav aria-label="Files" className={styles.filesPane}>
				{hash.hasInvalidHash && (
					<div className={styles.notice} role="alert">
						<p>This link's files couldn't be loaded.</p>
						<button
							className={styles.noticeButton}
							onClick={hash.dismissInvalidHash}
							type="button"
						>
							Dismiss
						</button>
					</div>
				)}
				<PlaygroundFiles
					activeFileName={activeFileName}
					files={files}
					icons={icons}
					onAdd={(fileName) => {
						if (files.some((file) => file.name === fileName)) {
							return;
						}

						setFiles([...files, { code: "", name: fileName }]);
						selectFile(fileName);
					}}
					onDelete={(fileName) => {
						const remainingFiles = files.filter(
							(file) => file.name !== fileName,
						);

						setFiles(remainingFiles);

						if (fileName === activeFileName && remainingFiles[0]) {
							selectFile(remainingFiles[0].name);
						}
					}}
					onRename={(fileName, newFileName) => {
						setFiles(
							files.map((file) =>
								file.name === fileName ? { ...file, name: newFileName } : file,
							),
						);

						if (fileName === activeFileName) {
							selectFile(newFileName);
						}
					}}
					onSelect={selectFile}
				/>
			</nav>
			<PlaygroundSeparator {...layout.filesSeparator} />
			<section aria-label="Editor" className={styles.pane} ref={editorRef}>
				<div className={styles.toolbar}>
					<span className={styles.fileTitle}>{activeFileName}</span>
					<div className={styles.toolbarEnd}>
						{activeFileType && (
							<span className={styles.fileTypeName}>{activeFileType.name}</span>
						)}
						<button
							className={styles.shareButton}
							onClick={() => {
								hash.copyLink().then(
									() => {
										setCopyStatus("copied");
									},
									() => {
										setCopyStatus("failed");
									},
								);
							}}
							type="button"
						>
							{copyStatus === "copied" ? icons.checkIcon : icons.linkIcon}
							<span aria-live="polite">
								{copyStatus === "copied"
									? "Copied"
									: copyStatus === "failed"
										? "Copy failed"
										: "Copy link"}
							</span>
						</button>
					</div>
				</div>
				{activeFile && activeParser && activeFileType && (
					<div
						className={styles.editorTransition}
						key={`${hash.loadCount}:${activeFile.name}`}
					>
						<PlaygroundEditor
							autoFocus={hasSelectedFile}
							canChange={!isPending}
							edit={edit}
							editorSupport={activeFileType.editorSupport}
							fileName={activeFile.name}
							initialCode={activeFile.code}
							onChange={(code) => {
								setFiles((previous) =>
									previous.map((file) =>
										file.name === activeFile.name ? { ...file, code } : file,
									),
								);
							}}
							parserName={playgroundParserNames[activeParser]}
							reports={reports}
							selection={selection}
						/>
					</div>
				)}
			</section>
			<PlaygroundSeparator {...layout.editorSeparator} />
			<section aria-label="Output" className={styles.pane} ref={outputRef}>
				<div className={styles.toolbar}>
					<div
						aria-label="Output view"
						className={styles.views}
						onKeyDown={(event) => {
							const index = views.findIndex(([value]) => value === view);
							const newIndex = {
								ArrowLeft: (index || views.length) - 1,
								ArrowRight: (index + 1) % views.length,
								End: views.length - 1,
								Home: 0,
							}[event.key];
							if (newIndex === undefined) {
								return;
							}

							event.preventDefault();
							changeView(views[newIndex][0]);
							event.currentTarget
								.querySelectorAll<HTMLElement>('[role="tab"]')
								.item(newIndex)
								.focus();
						}}
						role="tablist"
					>
						{views.map(([value, label]) => (
							<button
								aria-controls={`${outputId}-panel`}
								aria-selected={view === value}
								className={styles.viewButton}
								id={`${outputId}-${value}`}
								key={value}
								onClick={() => {
									changeView(value);
								}}
								role="tab"
								tabIndex={view === value ? 0 : -1}
								type="button"
							>
								{label}
								{value === "reports" && (
									// Reserves the count's space before the first lint.
									<span
										aria-hidden={!reports || undefined}
										className={styles.count}
										data-placeholder={!reports || undefined}
									>
										{` (${reports?.length ?? 0})`}
									</span>
								)}
								{value === "config" && !isDefaultPlaygroundConfig(config) && (
									<span className={styles.customized}>
										<span className="sr-only"> (customized)</span>
									</span>
								)}
							</button>
						))}
					</div>
					{isPending && response && (
						<span className={styles.pending}>Linting…</span>
					)}
				</div>
				<div
					aria-busy={isPending}
					aria-labelledby={`${outputId}-${view}`}
					className={styles.output}
					id={`${outputId}-panel`}
					ref={outputScrollRef}
					role="tabpanel"
					tabIndex={0}
				>
					{configRequest && (
						<div className={styles.outputContent} hidden={view !== "config"}>
							<PlaygroundConfigEditor
								config={config}
								onChange={setConfig}
								plugins={plugins}
								ruleRequest={configRequest}
							/>
						</div>
					)}
					{view !== "config" && (
						<div
							className={styles.outputContent}
							key={`${activeFileName}:${view}`}
						>
							{renderOutput()}
						</div>
					)}
				</div>
				<p className="sr-only" role="status">
					{reports &&
						!isPending &&
						`${reports.length} ${reports.length === 1 ? "report" : "reports"} in ${activeFileName}`}
				</p>
			</section>
		</div>
	);
}
