import type {
	PlaygroundRuleOption,
	PlaygroundRuleOptions,
} from "~/playground/types.ts";
import { useId, useState, type JSX } from "react";

import { PlaygroundMessage } from "./PlaygroundMessage.tsx";
import styles from "./PlaygroundRuleOptionsEditor.module.css";

export interface PlaygroundRuleOptionsEditorProps {
	/**
	 * Whether the rule is on, since options can't be set on a rule that's off.
	 */
	isEnabled: boolean;
	onChange: (option: PlaygroundRuleOption, value: unknown) => void;
	options: PlaygroundRuleOption[];
	ruleName: string;
	values: PlaygroundRuleOptions;
}

interface TextControlProps {
	describedBy: string;

	/**
	 * What to say when the text can't be read.
	 */
	error?: string;
	format: (value: unknown) => string;
	id: string;
	onChange: (value: unknown) => void;
	option: PlaygroundRuleOption;

	/**
	 * Reads what was typed, returning `undefined` if it can't be read.
	 */
	parse: (text: string) => undefined | { value: unknown };
	type: "number" | "text";
	value: unknown;
}

export function PlaygroundRuleOptionsEditor({
	isEnabled,
	onChange,
	options,
	ruleName,
	values,
}: PlaygroundRuleOptionsEditorProps): JSX.Element {
	const id = useId();
	const setCount = options.filter((option) => option.name in values).length;

	function renderControl(option: PlaygroundRuleOption): JSX.Element {
		const controlId = `${id}-${option.name}`;
		const describedBy = `${controlId}-description`;
		const value = values[option.name] ?? option.default;

		if (option.kind === "boolean") {
			return (
				<input
					aria-describedby={describedBy}
					checked={value === true}
					id={controlId}
					onChange={(event) => {
						onChange(option, event.target.checked);
					}}
					type="checkbox"
				/>
			);
		}

		if (option.kind === "choice") {
			const choices = option.choices ?? [];

			return (
				<select
					aria-describedby={describedBy}
					className={styles.control}
					id={controlId}
					onChange={(event) => {
						onChange(option, choices[Number(event.target.value)]);
					}}
					value={choices.indexOf(value as boolean | string)}
				>
					{choices.map((choice, index) => (
						<option key={index} value={index}>
							{String(choice)}
						</option>
					))}
				</select>
			);
		}

		if (option.kind === "number") {
			return (
				<TextControl
					describedBy={describedBy}
					format={(number) =>
						typeof number === "number" ? String(number) : ""
					}
					id={controlId}
					onChange={(number) => {
						onChange(option, number);
					}}
					option={option}
					parse={parseNumber}
					type="number"
					value={value}
				/>
			);
		}

		return getTextKind(option, value) === "strings" ? (
			<TextControl
				describedBy={describedBy}
				format={(strings) => (Array.isArray(strings) ? strings.join(", ") : "")}
				id={controlId}
				onChange={(strings) => {
					onChange(option, strings);
				}}
				option={option}
				parse={(text) => {
					const strings = text
						.split(",")
						.map((part) => part.trim())
						.filter(Boolean);

					// Without a default, no strings means leaving the option out.
					return {
						value:
							strings.length || option.default !== undefined
								? strings
								: undefined,
					};
				}}
				type="text"
				value={value}
			/>
		) : (
			<TextControl
				describedBy={describedBy}
				error="This isn't valid JSON yet."
				format={(json) => (json === undefined ? "" : JSON.stringify(json))}
				id={controlId}
				onChange={(json) => {
					onChange(option, json);
				}}
				option={option}
				parse={parseJson}
				type="text"
				value={value}
			/>
		);
	}

	return (
		<details className={styles.options}>
			<summary>
				Options
				<span className="sr-only"> for {ruleName}</span>
				{!!setCount && <span className={styles.count}>{setCount} set</span>}
			</summary>
			<fieldset className={styles.fields} disabled={!isEnabled}>
				<legend className="sr-only">Options for {ruleName}</legend>
				{!isEnabled && (
					<p className={styles.note}>Turn this rule on to set its options.</p>
				)}
				{options.map((option) => (
					<div className={styles.option} key={option.name}>
						<div className={styles.field} data-kind={option.kind}>
							<label htmlFor={`${id}-${option.name}`}>
								<code>{option.name}</code>
							</label>
							{renderControl(option)}
						</div>
						<p
							className={styles.description}
							id={`${id}-${option.name}-description`}
						>
							{option.description && (
								<PlaygroundMessage message={option.description} />
							)}
							{
								{
									json: " Written as JSON.",
									none: "",
									strings: " Separate values with commas.",
								}[
									getTextKind(option, values[option.name] ?? option.default) ??
										"none"
								]
							}
						</p>
					</div>
				))}
			</fieldset>
		</details>
	);
}

/**
 * Chooses how an option that's typed as text is written.
 * A list of strings is separated by commas unless one of them couldn't be read back that way.
 */
function getTextKind(
	option: PlaygroundRuleOption,
	value: unknown,
): "json" | "strings" | undefined {
	if (option.kind === "json") {
		return "json";
	}

	if (option.kind !== "strings") {
		return undefined;
	}

	return !Array.isArray(value) ||
		value.every(
			(entry) =>
				typeof entry === "string" &&
				!!entry &&
				entry === entry.trim() &&
				!entry.includes(","),
		)
		? "strings"
		: "json";
}

function parseJson(text: string): undefined | { value: unknown } {
	if (!text.trim()) {
		return { value: undefined };
	}

	try {
		return { value: JSON.parse(text) as unknown };
	} catch {
		return undefined;
	}
}

function parseNumber(text: string): undefined | { value: unknown } {
	if (!text.trim()) {
		return { value: undefined };
	}

	return Number.isFinite(Number(text)) ? { value: Number(text) } : undefined;
}

/**
 * An input for a value that's read from what's typed.
 * It keeps the text as typed until the value changes to something else, so typing isn't reformatted.
 */
function TextControl({
	describedBy,
	error,
	format,
	id,
	onChange,
	option,
	parse,
	type,
	value,
}: TextControlProps): JSX.Element {
	const valueKey = JSON.stringify(value);
	const [draft, setDraft] = useState({ text: format(value), valueKey });

	if (draft.valueKey !== valueKey) {
		setDraft({ text: format(value), valueKey });
	}

	const isInvalid = !parse(draft.text);
	const errorId = `${id}-error`;

	return (
		<>
			<input
				aria-describedby={
					isInvalid && error ? `${describedBy} ${errorId}` : describedBy
				}
				aria-invalid={isInvalid}
				className={styles.control}
				id={id}
				onBlur={() => {
					if (isInvalid) {
						setDraft({ text: format(value), valueKey });
					}
				}}
				onChange={(event) => {
					const parsed = parse(event.target.value);

					setDraft({
						text: event.target.value,
						valueKey: parsed
							? JSON.stringify(parsed.value ?? option.default)
							: draft.valueKey,
					});

					if (parsed) {
						onChange(parsed.value);
					}
				}}
				spellCheck={false}
				type={type}
				value={draft.text}
			/>
			{isInvalid && error && (
				<span className={styles.error} id={errorId} role="alert">
					{error}
				</span>
			)}
		</>
	);
}
