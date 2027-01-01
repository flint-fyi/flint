import rule from "./contentLocation.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			// flint-disable-next-line flint/invalidCodeLines
			code: `Stray text outside blocks
<template>
	<div>Hello</div>
</template>
`,
			snapshot: `Stray text outside blocks
~~~~~~~~~~~~~~~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
<template>
	<div>Hello</div>
</template>
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `
<template>
	<div>Hello</div>
</template>
`,
				},
			],
		},
		{
			// flint-disable-next-line flint/invalidCodeLines
			code: `hello`,
			snapshot: `hello
~~~~~
Content outside top-level blocks is ignored by the Vue compiler.`,
			suggestions: [
				{
					id: "removeContent",
					updated: ``,
				},
			],
		},
		{
			code: `
<template>
	<div>Hello</div>
</template>

console.log(1);

<script>
	console.log(2);
</script>
`,
			snapshot: `
<template>
	<div>Hello</div>
</template>

console.log(1);
~~~~~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.

<script>
	console.log(2);
</script>
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `
<template>
	<div>Hello</div>
</template>



<script>
	console.log(2);
</script>
`,
				},
			],
		},
		{
			code: `
<script setup>
	const greeting = "hello";
</script>
Trailing text
`,
			snapshot: `
<script setup>
	const greeting = "hello";
</script>
Trailing text
~~~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `
<script setup>
	const greeting = "hello";
</script>

`,
				},
			],
		},
		{
			code: `
<template>
	<div>Hello</div>
</template>

console.log(1);
console.log(2);

<script>
	export default {};
</script>
`,
			snapshot: `
<template>
	<div>Hello</div>
</template>

console.log(1);
~~~~~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
console.log(2);
~~~~~~~~~~~~~~~

<script>
	export default {};
</script>
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `
<template>
	<div>Hello</div>
</template>



<script>
	export default {};
</script>
`,
				},
			],
		},
		{
			code: `
Hello {{ value }} world
<template>
	<div>Hello</div>
</template>
`,
			snapshot: `
Hello {{ value }} world
~~~~~~~~~~~~~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
<template>
	<div>Hello</div>
</template>
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `

<template>
	<div>Hello</div>
</template>
`,
				},
			],
		},
		{
			code: `
<!-- heading -->
  Stray text
<template>
	<div>Hello</div>
</template>
<docs>Component docs</docs>
{{ value }}
`,
			snapshot: `
<!-- heading -->
  Stray text
  ~~~~~~~~~~
  Content outside top-level blocks is ignored by the Vue compiler.
<template>
	<div>Hello</div>
</template>
<docs>Component docs</docs>
{{ value }}
~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `
<!-- heading -->
  
<template>
	<div>Hello</div>
</template>
<docs>Component docs</docs>
{{ value }}
`,
				},
				{
					id: "removeContent",
					updated: `
<!-- heading -->
  Stray text
<template>
	<div>Hello</div>
</template>
<docs>Component docs</docs>

`,
				},
			],
		},
		{
			code: `
<template>
	<div>Hello</div>
</template>

first
<!-- comment -->
second

<script>
	export default {};
</script>
`,
			snapshot: `
<template>
	<div>Hello</div>
</template>

first
~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
<!-- comment -->
second
~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.

<script>
	export default {};
</script>
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `
<template>
	<div>Hello</div>
</template>


<!-- comment -->
second

<script>
	export default {};
</script>
`,
				},
				{
					id: "removeContent",
					updated: `
<template>
	<div>Hello</div>
</template>

first
<!-- comment -->


<script>
	export default {};
</script>
`,
				},
			],
		},
		{
			code: `
&amp; text &lt;
<template>
	<div>Hello</div>
</template>
`,
			snapshot: `
&amp; text &lt;
~~~~~~~~~~~~~~~
Content outside top-level blocks is ignored by the Vue compiler.
<template>
	<div>Hello</div>
</template>
`,
			suggestions: [
				{
					id: "removeContent",
					updated: `

<template>
	<div>Hello</div>
</template>
`,
				},
			],
		},
	],
	valid: [
		``,
		`   \n\t\n  `,
		`
<template>
	<div>Hello</div>
</template>

<script>
	export default {};
</script>

<style>
	div {
		color: red;
	}
</style>
`,
		`
<script>
	console.log(1);
</script>
`,
		`
<!-- A comment before the blocks -->
<template>
	<div>Hello {{ greeting }}</div>
</template>
<!-- A comment between the blocks -->
<script setup>
	const greeting = "there";
</script>
<!-- A comment after the blocks -->
`,
		`
<docs>Component docs</docs>
<i18n>{ "en": { "hello": "hello" } }</i18n>
<template>
	<div>Hello</div>
</template>
`,
		{
			code: `const value = 1;`,
			fileName: "file.ts",
		},
	],
});
