import { createRequire } from "node:module";

export interface TsrsBinding {
	Session: new (
		cwd: string,
		callbacks: string[],
		caseSensitive: boolean,
		runExternalCode: boolean,
	) => TsrsSession;
}

export interface TsrsSession {
	close(): void;
	request(
		method: string,
		payload: string,
		answerCallback: AnswerCallback,
	): string;
	requestBinary(
		method: string,
		payload: Uint8Array,
		answerCallback: AnswerCallback,
	): Uint8Array;
}

type AnswerCallback = (name: string, payload: string) => string;

const require = createRequire(import.meta.url);

export function loadTsrsBinding(): TsrsBinding {
	try {
		return require("../tsrs.node") as TsrsBinding;
	} catch (error) {
		throw new Error(
			"Could not load Flint's native tsrs binding. Build it from Flint's repository: pnpm --filter=typescript-language build:tsrs",
			{ cause: error },
		);
	}
}
