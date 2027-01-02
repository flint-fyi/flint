import "@flint.fyi/vue-language";

import rule from "../../../ts/src/rules/anyAssignments.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
<script setup lang="ts">
	import MyComponent from "./MyComponent.vue";
	declare const unsafe: any;
</script>
<template>
	<MyComponent :foo="unsafe" />
</template>
`,
			files: {
				"MyComponent.vue": `
<script setup lang="ts">
	defineProps<{ foo: string }>();
</script>
`,
			},
			snapshot: `
<script setup lang="ts">
	import MyComponent from "./MyComponent.vue";
	declare const unsafe: any;
</script>
<template>
	<MyComponent :foo="unsafe" />
	             ~~~~~~~~~~~~~
	             Unsafe assignment of a value of type \`any\`.
</template>
`,
		},
	],
	valid: [
		`
<script lang="ts">
	export default 1 as any;
</script>
`,
	],
});
