import { ruleTester } from "./ruleTester.ts";
import rule from "./testCaseOnlyFlags.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester.describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});

`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester.describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});

`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester.describe(rule, {
	valid: [],
	invalid: [
		{ code: "a", only: true, snapshot: "" },
	]
});

`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester.describe(rule, {
	valid: [],
	invalid: [
		{ code: "a", only: true, snapshot: "" },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	]
});

`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const { describe } = new RuleTester();

describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const { describe } = new RuleTester();

describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const { describe: describeRule } = new RuleTester();

describeRule(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const { describe: describeRule } = new RuleTester();

describeRule(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();
const describeRule = ruleTester.describe.bind(ruleTester);

describeRule(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();
const describeRule = ruleTester.describe.bind(ruleTester);

describeRule(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

new RuleTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

new RuleTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const testers = { rule: new RuleTester() };

testers.rule.describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const testers = { rule: new RuleTester() };

testers.rule.describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester["describe"](rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester["describe"](rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class CustomTester extends RuleTester {}

const customTester = new CustomTester();

customTester.describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class CustomTester extends RuleTester {}

const customTester = new CustomTester();

customTester.describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class CustomTester extends RuleTester {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
}

const customTester = new CustomTester();

customTester.describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class CustomTester extends RuleTester {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
}

const customTester = new CustomTester();

customTester.describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const CustomTester = class extends RuleTester {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
};

new CustomTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const CustomTester = class extends RuleTester {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
};

new CustomTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class GenericTester<T> extends RuleTester {
	value?: T;
}

class CustomTester extends GenericTester<string> {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
}

new CustomTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class GenericTester<T> extends RuleTester {
	value?: T;
}

class CustomTester extends GenericTester<string> {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
}

new CustomTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
		{
			code: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

type Constructor = new (...parameters: any[]) => RuleTester;

function withLogging<Base extends Constructor>(base: Base) {
	return class extends base {
		logging = true;
	};
}

class CustomTester extends withLogging(RuleTester) {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
}

new CustomTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
			snapshot: `
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

type Constructor = new (...parameters: any[]) => RuleTester;

function withLogging<Base extends Constructor>(base: Base) {
	return class extends base {
		logging = true;
	};
}

class CustomTester extends withLogging(RuleTester) {
	override describe(...parameters: Parameters<RuleTester["describe"]>): void {
		super.describe(...parameters);
	}
}

new CustomTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
		             ~~~~~~~~~~
		             Do not commit test cases with \`only: true\`.
	],
	invalid: []
});
`,
		},
	],
	valid: [
		`
import { describe } from "vitest";

import rule from "../ruleCreationMethods.js";

describe(rule.about.id, () => {
	const tests = {
		valid: [
			{ code: "a", only: true },
		],
		invalid: []
	};
	void tests;
});
`,
		`
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester.describe(rule, {
	valid: [
		{ code: "a", only: false },
	],
	invalid: [
		{ code: "b", only: false, snapshot: "" },
	]
});
`,
		`
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

const ruleTester = new RuleTester();

ruleTester.describe(rule, {
	valid: [
		"a",
		{ code: "b" },
	],
	invalid: []
});
`,
		`
import rule from "../ruleCreationMethods.js";

class OtherTester {
	describe(rule: unknown, cases: unknown): void {}
}

new OtherTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
		`
import rule from "../ruleCreationMethods.js";

declare function describe(rule: unknown, cases: unknown): void;

describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
		`
import { RuleTester } from "@flint.fyi/rule-tester";
import rule from "../ruleCreationMethods.js";

class CustomTester extends RuleTester {
	compare(rule: unknown, cases: unknown): void {}
}

new CustomTester().compare(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
		`
import rule from "../ruleCreationMethods.js";

declare const Unknown: any;

class OtherTester extends Unknown {
	describe(rule: unknown, cases: unknown): void {}
}

new OtherTester().describe(rule, {
	valid: [
		{ code: "a", only: true },
	],
	invalid: []
});
`,
	],
});
