import type { PlaygroundRange, PlaygroundReport } from "~/playground/types.ts";
import type { JSX } from "react";

import { PlaygroundMessage } from "./PlaygroundMessage.tsx";
import styles from "./PlaygroundReports.module.css";

export interface PlaygroundReportsProps {
	hasEnabledRules: boolean;
	onConfigure: (ruleId?: string) => void;
	onSelect: (range: PlaygroundRange) => void;
	parserName: string;
	reports: PlaygroundReport[];
}

export function PlaygroundReports({
	hasEnabledRules,
	onConfigure,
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

	return (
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
				</li>
			))}
		</ol>
	);
}
