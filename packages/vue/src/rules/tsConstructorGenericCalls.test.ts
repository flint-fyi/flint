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
		{
			code: `
<script setup lang="ts">
	defineExpose({
		create() {
			const value = new Map<string, number>();
			return value;
		},
	});
</script>
`,
			options: { style: "type-annotation" },
			output: `
<script setup lang="ts">
	defineExpose({
		create() {
			const value: Map<string, number> = new Map();
			return value;
		},
	});
</script>
`,
			snapshot: `
<script setup lang="ts">
	defineExpose({
		create() {
			const value = new Map<string, number>();
			                     ~~~~~~~~~~~~~~~~
			                     Prefer specifying the type argument on the type annotation instead of the constructor call.
			return value;
		},
	});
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
		{
			code: `
<script lang="ts">
	export default new Map<string, number>();
</script>
`,
			options: { style: "type-annotation" },
		},
		{
			code: `
<script setup lang="ts">
	defineExpose(new Map<string, number>());
</script>
`,
			options: { style: "type-annotation" },
		},
	],
});
