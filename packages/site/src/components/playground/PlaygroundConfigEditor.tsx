import { getPlaygroundConfigCode } from "~/playground/getPlaygroundConfigCode.ts";
import {
	defaultPlaygroundConfig,
	isDefaultPlaygroundConfig,
	isPlaygroundRuleEnabled,
	setPlaygroundPreset,
	setPlaygroundRule,
} from "~/playground/playgroundConfig.ts";
import type { PlaygroundConfig, PlaygroundPlugin } from "~/playground/types.ts";
import { useEffect, useId, useState, type JSX } from "react";

import styles from "./PlaygroundConfigEditor.module.css";
import { PlaygroundMessage } from "./PlaygroundMessage.tsx";

export interface PlaygroundConfigEditorProps {
	config: PlaygroundConfig;
	onChange: (config: PlaygroundConfig) => void;
	plugins: readonly PlaygroundPlugin[];
}

const copiedDuration = 2000;

export function PlaygroundConfigEditor({
	config,
	onChange,
	plugins,
}: PlaygroundConfigEditorProps): JSX.Element {
	const [copyStatus, setCopyStatus] = useState<"copied" | "failed">();
	const [filter, setFilter] = useState("");
	const presetsId = useId();
	const rulesId = useId();
	const code = getPlaygroundConfigCode(config, plugins);
	const filterText = filter.trim().toLowerCase();
	const filteredPlugins = plugins
		.map((plugin) => ({
			...plugin,
			rules: plugin.rules.filter((rule) =>
				`${plugin.id}/${rule.id} ${rule.description}`
					.toLowerCase()
					.includes(filterText),
			),
		}))
		.filter((plugin) => plugin.rules.length);
	const ruleCount = plugins.reduce(
		(count, plugin) => count + plugin.rules.length,
		0,
	);
	const filteredRuleCount = filteredPlugins.reduce(
		(count, plugin) => count + plugin.rules.length,
		0,
	);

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

	return (
		<div className={styles.config}>
			<section aria-labelledby={presetsId}>
				<div className={styles.heading}>
					<h2 id={presetsId}>Presets</h2>
					<button
						className={styles.button}
						disabled={isDefaultPlaygroundConfig(config)}
						onClick={() => {
							onChange(defaultPlaygroundConfig);
						}}
						type="button"
					>
						Reset config
					</button>
				</div>
				{plugins.map((plugin) => (
					<fieldset className={styles.presets} key={plugin.id}>
						<legend>{plugin.name}</legend>
						{plugin.presets.map((preset) => (
							<label className={styles.preset} key={preset}>
								<input
									checked={config[plugin.id].presets.includes(preset)}
									onChange={(event) => {
										onChange(
											setPlaygroundPreset(
												config,
												plugin.id,
												preset,
												event.target.checked,
											),
										);
									}}
									type="checkbox"
								/>
								<code>{preset}</code>
							</label>
						))}
					</fieldset>
				))}
			</section>
			<details className={styles.file}>
				<summary>
					<code>flint.config.ts</code>
				</summary>
				<button
					className={styles.button}
					onClick={() => {
						navigator.clipboard.writeText(code).then(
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
					<span aria-live="polite">
						{copyStatus === "copied"
							? "Copied"
							: copyStatus === "failed"
								? "Copy failed"
								: "Copy config"}
					</span>
				</button>
				<pre className={styles.code}>
					<code>{code}</code>
				</pre>
			</details>
			<section aria-labelledby={rulesId}>
				<div className={styles.heading}>
					<h2 id={rulesId}>Rules</h2>
					<span className={styles.ruleCount} role="status">
						{filterText
							? `${filteredRuleCount} of ${ruleCount} rules`
							: `${ruleCount} rules`}
					</span>
				</div>
				<input
					aria-label="Filter rules"
					className={styles.filter}
					onChange={(event) => {
						setFilter(event.target.value);
					}}
					placeholder="Filter rules"
					type="search"
					value={filter}
				/>
				{filteredPlugins.map((plugin) => (
					<ul
						aria-label={`${plugin.name} rules`}
						className={styles.rules}
						key={plugin.id}
					>
						{plugin.rules.map((rule) => (
							<li className={styles.rule} key={rule.id}>
								<label className={styles.ruleName}>
									<input
										checked={isPlaygroundRuleEnabled(config[plugin.id], rule)}
										onChange={(event) => {
											onChange(
												setPlaygroundRule(
													config,
													plugin.id,
													rule,
													event.target.checked,
												),
											);
										}}
										type="checkbox"
									/>
									<code>
										{plugin.id}/{rule.id}
									</code>
								</label>
								<p className={styles.description}>
									<PlaygroundMessage message={rule.description} />{" "}
									<a
										href={`/rules/${plugin.id}/${rule.id.toLowerCase()}/`}
										rel="noreferrer"
										target="_blank"
									>
										Docs
										<span className="sr-only">
											{" "}
											for {plugin.id}/{rule.id} (opens in a new tab)
										</span>
									</a>
								</p>
							</li>
						))}
					</ul>
				))}
				{!filteredRuleCount && (
					<p className={styles.empty}>No rules match that filter.</p>
				)}
			</section>
		</div>
	);
}
