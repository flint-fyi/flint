import { getPlaygroundConfigCode } from "~/playground/getPlaygroundConfigCode.ts";
import { matchesPlaygroundRule } from "~/playground/matchesPlaygroundRule.ts";
import {
	clearPlaygroundRule,
	defaultPlaygroundConfig,
	isDefaultPlaygroundConfig,
	isPlaygroundRuleEnabled,
	setPlaygroundPreset,
	setPlaygroundRule,
} from "~/playground/playgroundConfig.ts";
import type {
	PlaygroundConfig,
	PlaygroundPlugin,
	PlaygroundPluginId,
} from "~/playground/types.ts";
import { useEffect, useId, useState, type JSX } from "react";

import styles from "./PlaygroundConfigEditor.module.css";
import { PlaygroundMessage } from "./PlaygroundMessage.tsx";

export interface PlaygroundConfigEditorProps {
	config: PlaygroundConfig;
	onChange: (config: PlaygroundConfig) => void;
	plugins: readonly PlaygroundPlugin[];

	/**
	 * Asks to show only a rule, each time this is a new object with a rule.
	 */
	ruleRequest?: PlaygroundRuleRequest;
}

export interface PlaygroundRuleRequest {
	ruleId?: string;
}

type RuleState = "all" | "disabled" | "enabled" | "overridden";

const copiedDuration = 2000;
const narrowQuery = "(width < 50rem)";

export function PlaygroundConfigEditor({
	config,
	onChange,
	plugins,
	ruleRequest,
}: PlaygroundConfigEditorProps): JSX.Element {
	const [closedPluginIds, setClosedPluginIds] = useState<PlaygroundPluginId[]>(
		[],
	);
	const [copyStatus, setCopyStatus] = useState<"copied" | "failed">();
	const [filter, setFilter] = useState(ruleRequest?.ruleId ?? "");
	const [handledRuleRequest, setHandledRuleRequest] = useState(ruleRequest);
	const [isPresetsOpen, setIsPresetsOpen] = useState(
		() => !matchMedia(narrowQuery).matches,
	);
	const [keptRuleIds, setKeptRuleIds] = useState<string[]>([]);
	const [onlyRuleId, setOnlyRuleId] = useState(ruleRequest?.ruleId);
	const [ruleState, setRuleState] = useState<RuleState>("all");
	const id = useId();
	const isFiltering = !!filter.trim() || ruleState !== "all";
	const isDefault = isDefaultPlaygroundConfig(config);
	const code = getPlaygroundConfigCode(config, plugins);
	const groups = plugins.map((plugin) => {
		const pluginConfig = config[plugin.id];
		const rules = plugin.rules.map((rule) => ({
			hasOwnSetting: Object.hasOwn(pluginConfig.rules, rule.id),
			isEnabled: isPlaygroundRuleEnabled(pluginConfig, rule),
			rule,
		}));

		return {
			enabledCount: rules.filter((entry) => entry.isEnabled).length,
			overriddenCount: rules.filter((entry) => entry.hasOwnSetting).length,
			plugin,
			rules: rules.filter(
				({ hasOwnSetting, isEnabled, rule }) =>
					(onlyRuleId
						? onlyRuleId === `${plugin.id}/${rule.id}`
						: matchesPlaygroundRule(plugin.id, rule, filter.trim())) &&
					(ruleState === "all" ||
						keptRuleIds.includes(`${plugin.id}/${rule.id}`) ||
						(ruleState === "disabled" && !isEnabled) ||
						(ruleState === "enabled" && isEnabled) ||
						(ruleState === "overridden" && hasOwnSetting)),
			),
		};
	});
	const overriddenCount = sum(groups.map((group) => group.overriddenCount));
	const ruleCount = sum(plugins.map((plugin) => plugin.rules.length));
	const shownRuleCount = sum(groups.map((group) => group.rules.length));

	if (ruleRequest !== handledRuleRequest) {
		setHandledRuleRequest(ruleRequest);

		if (ruleRequest?.ruleId) {
			setClosedPluginIds([]);
			setFilter(ruleRequest.ruleId);
			setKeptRuleIds([]);
			setOnlyRuleId(ruleRequest.ruleId);
			setRuleState("all");
		}
	}

	function changeFilters(newFilter: string, newRuleState: RuleState): void {
		setClosedPluginIds([]);
		setFilter(newFilter);
		setKeptRuleIds([]);
		setOnlyRuleId(undefined);
		setRuleState(newRuleState);

		const filters = document.getElementById(`${id}-filters`);
		const heading = document.getElementById(`${id}-rules`);

		// Shows the first of the new rules when the filters are stuck over later ones.
		if (
			filters &&
			heading &&
			heading.getBoundingClientRect().bottom <
				filters.getBoundingClientRect().top - heading.offsetHeight
		) {
			heading.scrollIntoView();
		}
	}

	/**
	 * Keeps a rule listed after a change that the shown rule state would hide.
	 */
	function keepRule(ruleId: string): void {
		if (ruleState !== "all") {
			setKeptRuleIds([...keptRuleIds, ruleId]);
		}
	}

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
			<div className={styles.heading}>
				<p className={styles.hint}>
					Changes apply as you make them and are saved in the link you copy.
				</p>
				<button
					aria-disabled={isDefault}
					className={styles.button}
					onClick={() => {
						if (!isDefault) {
							onChange(defaultPlaygroundConfig);
						}
					}}
					type="button"
				>
					Reset config
				</button>
			</div>
			<details
				className={styles.section}
				onToggle={(event) => {
					setIsPresetsOpen(event.currentTarget.open);
				}}
				open={isPresetsOpen}
			>
				<summary>
					<h2>Presets</h2>
					<span className={styles.count}>
						{sum(plugins.map((plugin) => config[plugin.id].presets.length))}{" "}
						enabled
					</span>
				</summary>
				{plugins.map((plugin) => (
					<div
						aria-labelledby={`${id}-${plugin.id}-presets`}
						className={styles.presets}
						key={plugin.id}
						role="group"
					>
						<div className={styles.heading}>
							<span
								className={styles.pluginName}
								id={`${id}-${plugin.id}-presets`}
							>
								{plugin.name}
							</span>
							<a
								className={styles.link}
								href={`/rules/${plugin.id}/#presets`}
								rel="noreferrer"
								target="_blank"
							>
								About these presets
								<span className="sr-only">
									{" "}
									for {plugin.name} (opens in a new tab)
								</span>
							</a>
						</div>
						<div className={styles.presetList}>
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
									<span className={styles.count}>
										{
											plugin.rules.filter((rule) =>
												rule.presets.includes(preset),
											).length
										}{" "}
										rules
									</span>
								</label>
							))}
						</div>
					</div>
				))}
			</details>
			<details className={styles.section}>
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
				<pre
					aria-label="flint.config.ts"
					className={styles.code}
					role="region"
					tabIndex={0}
				>
					<code>{code}</code>
				</pre>
			</details>
			<section aria-labelledby={`${id}-rules`}>
				<div className={styles.heading}>
					<h2 id={`${id}-rules`}>Rules</h2>
					<span className={styles.ruleCount}>
						<span className={styles.count} role="status">
							{isFiltering
								? `${shownRuleCount} of ${ruleCount} rules shown`
								: `${sum(groups.map((group) => group.enabledCount))} of ${ruleCount} rules enabled`}
						</span>
						{isFiltering && (
							<button
								className={styles.button}
								onClick={() => {
									document.getElementById(`${id}-filter`)?.focus();
									changeFilters("", "all");
								}}
								type="button"
							>
								Clear filters
							</button>
						)}
					</span>
				</div>
				<div className={styles.filters} id={`${id}-filters`}>
					<input
						aria-label="Filter rules"
						className={styles.filter}
						id={`${id}-filter`}
						onChange={(event) => {
							changeFilters(event.target.value, ruleState);
						}}
						onFocus={(event) => {
							// Brings the first rules into a short output pane.
							if (matchMedia(narrowQuery).matches) {
								event.currentTarget.parentElement?.scrollIntoView();
							}
						}}
						placeholder="Rule, description, or preset"
						type="search"
						value={filter}
					/>
					<select
						aria-label="Rules to show"
						className={styles.filter}
						onChange={(event) => {
							changeFilters(filter, event.target.value as RuleState);
						}}
						value={ruleState}
					>
						<option value="all">All rules</option>
						<option value="enabled">Enabled</option>
						<option value="disabled">Disabled</option>
						<option value="overridden">Overridden ({overriddenCount})</option>
					</select>
				</div>
				{groups.map(
					({ enabledCount, plugin, rules }) =>
						!!rules.length && (
							<details
								className={styles.section}
								key={plugin.id}
								onToggle={(event) => {
									setClosedPluginIds(
										event.currentTarget.open
											? closedPluginIds.filter(
													(pluginId) => pluginId !== plugin.id,
												)
											: [...closedPluginIds, plugin.id],
									);
								}}
								open={!closedPluginIds.includes(plugin.id)}
							>
								<summary>
									<h3>{plugin.name}</h3>
									<span className={styles.count}>
										{enabledCount} of {plugin.rules.length} enabled
									</span>
								</summary>
								<ul
									aria-label={`${plugin.name} rules`}
									className={styles.rules}
								>
									{rules.map(({ hasOwnSetting, isEnabled, rule }) => {
										const ruleId = `${id}-${plugin.id}-${rule.id}`;

										return (
											<li className={styles.rule} key={rule.id}>
												<div className={styles.ruleHeading}>
													<label className={styles.ruleName}>
														<input
															aria-describedby={`${ruleId}-description ${ruleId}-state`}
															checked={isEnabled}
															data-rule={`${plugin.id}/${rule.id}`}
															onChange={(event) => {
																keepRule(`${plugin.id}/${rule.id}`);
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
													<span className={styles.ruleState}>
														<span id={`${ruleId}-state`}>
															{hasOwnSetting && (
																<strong>
																	Turned {isEnabled ? "on" : "off"} here.{" "}
																</strong>
															)}
															{rule.presets.length
																? `In ${rule.presets.join(", ")}`
																: "Not in a preset"}
														</span>
														{hasOwnSetting && (
															<button
																className={styles.button}
																onClick={(event) => {
																	event.currentTarget
																		.closest("li")
																		?.querySelector("input")
																		?.focus();
																	keepRule(`${plugin.id}/${rule.id}`);
																	onChange(
																		clearPlaygroundRule(
																			config,
																			plugin.id,
																			rule.id,
																		),
																	);
																}}
																type="button"
															>
																Use presets
																<span className="sr-only">
																	{" "}
																	for {plugin.id}/{rule.id}
																</span>
															</button>
														)}
													</span>
												</div>
												<p className={styles.description}>
													<span id={`${ruleId}-description`}>
														<PlaygroundMessage message={rule.description} />
													</span>{" "}
													<a
														className={styles.link}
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
										);
									})}
								</ul>
							</details>
						),
				)}
				{!shownRuleCount && (
					<p className={styles.empty}>
						{ruleState === "overridden" && !filter.trim()
							? "No rules are overridden."
							: "No rules match."}
					</p>
				)}
			</section>
		</div>
	);
}

function sum(values: number[]): number {
	return values.reduce((total, value) => total + value, 0);
}
