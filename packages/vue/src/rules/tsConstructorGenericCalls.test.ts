import "@flint.fyi/vue-language";

import rule from "../../../ts/src/rules/constructorGenericCalls.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
<script setup lang="ts">
	const value: Map<string, number> = new Map();
</script>
`,
			output: `
<script setup lang="ts">
	const value = new Map<string, number>();
</script>
`,
			snapshot: `
<script setup lang="ts">
	const value: Map<string, number> = new Map();
	                ~~~~~~~~~~~~~~~~
	                Prefer specifying the type argument on the constructor call instead of the type annotation.
</script>
`,
		},
	],
	valid: [
		`
<script setup lang="ts">
	const value = new Map<string, number>();
</script>
`,
	],
});
