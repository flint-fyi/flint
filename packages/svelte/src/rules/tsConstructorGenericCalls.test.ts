import "@flint.fyi/svelte-language";

import rule from "../../../ts/src/rules/constructorGenericCalls.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
<script lang="ts">
	const value: Map<string, number> = new Map();
</script>
`,
			output: `
<script lang="ts">
	const value = new Map<string, number>();
</script>
`,
			snapshot: `
<script lang="ts">
	const value: Map<string, number> = new Map();
	                ~~~~~~~~~~~~~~~~
	                Prefer specifying the type argument on the constructor call instead of the type annotation.
</script>
`,
		},
	],
	valid: [
		`
<script lang="ts">
	const value = new Map<string, number>();
</script>
`,
	],
});
