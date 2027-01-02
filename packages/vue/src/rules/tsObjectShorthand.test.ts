import "@flint.fyi/vue-language";

import rule from "../../../ts/src/rules/objectShorthand.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
<template>
	<MyComponent :config="{ handler: function () {} }" />
</template>
`,
			snapshot: `
<template>
	<MyComponent :config="{ handler: function () {} }" />
	                        ~~~~~~~~~~~~~~~~~~~~~~~
	                        Function expressions in object literals can use method shorthand syntax.
</template>
`,
		},
	],
	valid: [
		`
<template>
	<MyComponent :handler="function () {}" />
</template>
`,
	],
});
