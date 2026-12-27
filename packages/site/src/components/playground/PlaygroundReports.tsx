import type {
	PlaygroundChange,
	PlaygroundRange,
	PlaygroundReport,
} from "~/playground/types.ts";
import type { JSX } from "react";

import { getPlaygroundChangeLabel } from "./getPlaygroundChangeLabel.ts";
import { PlaygroundMessage } from "./PlaygroundMessage.tsx";
import styles from "./PlaygroundReports.module.css";

export interface PlaygroundReportsProps {
	hasEnabledRules: boolean;

	/**
	 * Whether the reports are for an older version of the file, so their changes can't be made.
	 */
	isOutdated: boolean;
	onChange: (changes: PlaygroundChange[]) => void;
	onConfigure: (ruleId?: string) => void;

	/**
	 * Applies every fix, if any report has one.
	 */
	onFixAll: (() => void) | undefined;
	onSelect: (range: PlaygroundRange) => void;
	parserName: string;
	reports: PlaygroundReport[];
}

export function PlaygroundReports({
	hasEnabledRules,
	isOutdated,
	onChange,
	onConfigure,
	onFixAll,
	onSelect,
	parserName,
	reports,
}: PlaygroundReportsProps): JSX.Element {
	if (!reports.length) {
		return hasEnabledRules ? (
			<p className={styles.empty}>No reports. Nice! 🎉</p>
		) : (
			<div className={styles.empty}>
				<p>No rules are enabled for this file.</p>
				<button
					className={styles.configure}
					onClick={() => {
						onConfigure();
					}}
					type="button"
				>
					Open Config
				</button>
			</div>
		);
	}

	const fixableCount = reports.filter((report) => report.fix).length;

	function renderChange(
		label: string,
		report: PlaygroundReport,
		changes: PlaygroundChange[],
	): JSX.Element {
		return (
			<button
				aria-disabled={isOutdated}
				className={styles.change}
				key={label}
				onClick={() => {
					if (!isOutdated) {
						onChange(changes);
					}
				}}
				type="button"
			>
				{label}
				<span className="sr-only">
					{" "}
					for {report.id} at line {report.line + 1}
				</span>
			</button>
		);
	}

	return (
		<>
			{onFixAll && (
				<div className={styles.fixAll}>
					<span>
						{fixableCount} of {reports.length}{" "}
						{reports.length === 1 ? "report" : "reports"}{" "}
						{fixableCount === 1 ? "has a fix" : "have fixes"}.
					</span>
					<button
						aria-disabled={isOutdated}
						className={styles.change}
						onClick={() => {
							if (!isOutdated) {
								onFixAll();
							}
						}}
						type="button"
					>
						Apply fixes
					</button>
				</div>
			)}
			<ol className={styles.reports}>
				{reports.map((report, index) => (
					<li className={styles.report} data-source={report.source} key={index}>
						<button
							className={styles.location}
							onClick={() => {
								onSelect({ begin: report.begin, end: report.end });
							}}
							type="button"
						>
							{report.line + 1}:{report.column + 1}
							<span className="sr-only">
								{" "}
								(line {report.line + 1}, column {report.column + 1})
							</span>
						</button>
						<span className={styles.message}>
							{report.source === "flint" ? (
								<PlaygroundMessage message={report.message} />
							) : (
								report.message
							)}
						</span>
						<span className={styles.id}>
							<span className={styles.source}>
								{report.source === "flint" ? "Flint" : parserName}
							</span>{" "}
							{report.url ? (
								<a href={report.url} rel="noreferrer" target="_blank">
									{report.id}
									<span className="sr-only"> (opens in a new tab)</span>
								</a>
							) : (
								report.id
							)}
							{report.source === "flint" && (
								<>
									{" "}
									<button
										className={styles.configure}
										onClick={() => {
											onConfigure(report.id);
										}}
										type="button"
									>
										Configure
										<span className="sr-only"> {report.id}</span>
									</button>
								</>
							)}
						</span>
						{(report.fix ?? report.suggestions) && (
							<span className={styles.changes}>
								{report.fix && renderChange("Fix", report, report.fix)}
								{report.suggestions?.map((suggestion) =>
									renderChange(
										getPlaygroundChangeLabel(suggestion.id),
										report,
										suggestion.changes,
									),
								)}
							</span>
						)}
					</li>
				))}
			</ol>
		</>
	);
}
