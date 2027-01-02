import "@flint.fyi/vue-language";

import rule from "../../../ts/src/rules/functionNameMatches.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
<script setup lang="ts">
	const value = function other() {};
</script>
`,
			snapshot: `
<script setup lang="ts">
	const value = function other() {};
	                       ~~~~~
	                       Function name \`other\` does not match assigned name \`value\`.
</script>
`,
		},
	],
	valid: [
		`
<script setup lang="ts">
	defineExpose(function named() {});
</script>
`,
	],
});
