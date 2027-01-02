import "@flint.fyi/svelte-language";

import rule from "../../../ts/src/rules/functionNameMatches.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
<script lang="ts">
	const handlers = { onclick: function submit() {} };
</script>
<button {...handlers}>Submit</button>
`,
			snapshot: `
<script lang="ts">
	const handlers = { onclick: function submit() {} };
	                                     ~~~~~~
	                                     Function name \`submit\` does not match assigned name \`onclick\`.
</script>
<button {...handlers}>Submit</button>
`,
		},
	],
	valid: [`<button onclick={function submit() {}}>Submit</button>`],
});
