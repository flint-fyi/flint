import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

import rule from "./regexResultArrayGroups.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match[1];
}
`,
			output: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match.groups!.foo;
}
`,
			snapshot: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match[1];
                        ~~
                        Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
}
`,
		},
		{
			code: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.[1];
}
`,
			output: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.groups!.foo;
}
`,
			snapshot: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.[1];
                          ~~
                          Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
}
`,
		},
		{
			code: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.[(1)];
}
`,
			output: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.groups!.foo;
}
`,
			snapshot: `
const regex = /a(?<foo>b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.[(1)];
                          ~~~~
                          Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
}
`,
		},
		{
			code: `
const regex = /(a)(?<bar>b)c/;
let match;
while (match = regex.exec("text")) {
    const first = match[1];
    const second = match[2];
}
`,
			output: `
const regex = /(a)(?<bar>b)c/;
let match;
while (match = regex.exec("text")) {
    const first = match[1];
    const second = match.groups!.bar;
}
`,
			snapshot: `
const regex = /(a)(?<bar>b)c/;
let match;
while (match = regex.exec("text")) {
    const first = match[1];
    const second = match[2];
                         ~~
                         Use \`.groups!.bar\` instead of numeric index for the named capturing group 'bar'.
}
`,
		},
		{
			code: `
const regex = /(?<first>a)(?<second>b)c/;
let match;
while (match = regex.exec("text")) {
    const [, first, second] = match;
}
`,
			snapshot: `
const regex = /(?<first>a)(?<second>b)c/;
let match;
while (match = regex.exec("text")) {
    const [, first, second] = match;
}
`,
		},
		{
			code: `
const result = "text".match(/a(?<foo>b)c/)!;
const value = result[1];
`,
			output: `
const result = "text".match(/a(?<foo>b)c/)!;
const value = result.groups!.foo;
`,
			snapshot: `
const result = "text".match(/a(?<foo>b)c/)!;
const value = result[1];
                     ~~
                     Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
`,
		},
		{
			code: `
const match = /(?<foo>test)/u.exec("text")!;
match[1];
`,
			output: `
const match = /(?<foo>test)/u.exec("text")!;
match.groups!.foo;
`,
			snapshot: `
const match = /(?<foo>test)/u.exec("text")!;
match[1];
      ~~
      Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
`,
		},
		{
			code: `
/(?<bar>test)/u.exec("text")?.[1];
`,
			output: `
/(?<bar>test)/u.exec("text")?.groups!.bar;
`,
			snapshot: `
/(?<bar>test)/u.exec("text")?.[1];
                               ~~
                               Use \`.groups!.bar\` instead of numeric index for the named capturing group 'bar'.
`,
		},
		{
			code: `
const match = /(?<baz>test)/u.exec("text");
match?.[1];
`,
			output: `
const match = /(?<baz>test)/u.exec("text");
match?.groups!.baz;
`,
			snapshot: `
const match = /(?<baz>test)/u.exec("text");
match?.[1];
        ~~
        Use \`.groups!.baz\` instead of numeric index for the named capturing group 'baz'.
`,
		},
		{
			code: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    match[1];
}
`,
			output: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    match.groups!.foo;
}
`,
			snapshot: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    match[1];
          ~~
          Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
}
`,
		},
		{
			code: `
const match = /(?<bar>test)/u.exec("text");
match
    ? match[1]
    : null;
`,
			output: `
const match = /(?<bar>test)/u.exec("text");
match
    ? match.groups!.bar
    : null;
`,
			snapshot: `
const match = /(?<bar>test)/u.exec("text");
match
    ? match[1]
            ~~
            Use \`.groups!.bar\` instead of numeric index for the named capturing group 'bar'.
    : null;
`,
		},
		{
			code: `
const match = /(?<baz>test)/u.exec("text");
match && match[1];
`,
			output: `
const match = /(?<baz>test)/u.exec("text");
match && match.groups!.baz;
`,
			snapshot: `
const match = /(?<baz>test)/u.exec("text");
match && match[1];
               ~~
               Use \`.groups!.baz\` instead of numeric index for the named capturing group 'baz'.
`,
		},
		{
			code: `
const match = /(?<qux>test)/u.exec("text");
if (!match) {
} else {
    match[1];
}
`,
			output: `
const match = /(?<qux>test)/u.exec("text");
if (!match) {
} else {
    match.groups!.qux;
}
`,
			snapshot: `
const match = /(?<qux>test)/u.exec("text");
if (!match) {
} else {
    match[1];
          ~~
          Use \`.groups!.qux\` instead of numeric index for the named capturing group 'qux'.
}
`,
		},
		{
			code: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    match[1];
}
`,
			fileName: "file.js",
			files: createRuleTesterTSConfig({
				allowJs: true,
				checkJs: false,
				noEmit: true,
			}),
			snapshot: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    match[1];
          ~~
          Use \`.groups.foo\` instead of numeric index for the named capturing group 'foo'.
}
`,
			suggestions: [
				{
					id: "useNamedGroup",
					updated: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    match.groups.foo;
}
`,
				},
			],
		},
		{
			code: `
"text".match(new RegExp("(?<foo>t)"))?.[1];
`,
			output: `
"text".match(new RegExp("(?<foo>t)"))?.groups!.foo;
`,
			snapshot: `
"text".match(new RegExp("(?<foo>t)"))?.[1];
                                        ~~
                                        Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
`,
		},
		{
			code: `
new RegExp("\\\\((?<foo>\\\\d)", "u").exec("text")?.[1];
`,
			output: `
new RegExp("\\\\((?<foo>\\\\d)", "u").exec("text")?.groups!.foo;
`,
			snapshot: `
new RegExp("\\\\((?<foo>\\\\d)", "u").exec("text")?.[1];
                                                 ~~
                                                 Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
`,
		},
		{
			code: `
const regex = /(?<foo>t)/g;
let match: RegExpExecArray | null = null;
match = regex.exec("text");
while (match) {
    const value = match[1];
    match = regex.exec("text");
}
`,
			output: `
const regex = /(?<foo>t)/g;
let match: RegExpExecArray | null = null;
match = regex.exec("text");
while (match) {
    const value = match.groups!.foo;
    match = regex.exec("text");
}
`,
			snapshot: `
const regex = /(?<foo>t)/g;
let match: RegExpExecArray | null = null;
match = regex.exec("text");
while (match) {
    const value = match[1];
                        ~~
                        Use \`.groups!.foo\` instead of numeric index for the named capturing group 'foo'.
    match = regex.exec("text");
}
`,
		},
	],
	valid: [
		`
"text".match(new RegExp("(t)"))?.[1];
`,
		`
new RegExp("(t)").exec("text")?.[1];
`,
		`
"text".match(new RegExp("(?<foo>t)", "g"))?.[1];
`,
		`
declare const flags: string;
"text".match(new RegExp("(?<foo>t)", flags))?.[1];
`,
		`
let match = /(?<year>\\d{4})/u.exec("text");
match = /(\\d{2}):(\\d{2})/u.exec("text");
match?.[1];
`,
		`
let match: RegExpExecArray | null;
match = /(?<year>\\d{4})/u.exec("text");
match = /(\\d{2}):(\\d{2})/u.exec("text");
match?.[1];
`,
		`
let match = /(?<year>\\d{4})/u.exec("text");
match = /(?<hour>\\d{2}):(\\d{2})/u.exec("text");
match?.[1];
`,
		`
declare function getMatch(): RegExpExecArray | null;
let match = /(?<foo>t)/u.exec("text");
function update() {
    match = getMatch();
}
match?.[1];
`,
		`
declare const matches: RegExpExecArray[];
let match = /(?<foo>t)/u.exec("text");
[match] = matches;
match?.[1];
`,
		`
declare const matches: RegExpExecArray[];
for (let match of matches) {
    match[1];
    match = /(?<foo>t)/u.exec("text")!;
}
`,
		`
function getFirst(match: RegExpExecArray | null) {
    match ??= /(?<foo>t)/u.exec("text");
    return match?.[1];
}
`,
		`
let regex = /(?<foo>t)/u;
regex = /(t)/u;
regex.exec("text")?.[1];
`,
		`
let regex: RegExp;
const previous = regex!;
regex = previous;
regex.exec("text")?.[1];
`,
		`
const regex = /regexp/;
let match;
while (match = regex.exec("text")) {
    const value = match[0];
}
`,
		`
const regex = /a(b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match[1];
}
`,
		`
const regex = /a(b)c/;
let match;
while (match = regex.exec("text")) {
    const value = match?.[1];
}
`,
		`
const regex = /a(b)c/;
type Match = RegExpExecArray & { unknown: string };
let match: Match | null;
while (match = regex.exec("text") as Match | null) {
    const value = match.unknown;
}
`,
		`
const regex = /a(?<foo>b)c/;
type Match = RegExpExecArray & { unknown: string };
let match: Match | null;
while (match = regex.exec("text") as Match | null) {
    const value = match.unknown;
}
`,
		`
const regex = /reg[[exp]]/v;
let match;
while (match = regex.exec("text")) {
    const value = match[0];
}
`,
		`
const result = "text".match(/regexp/)!;
const value = result[1];
`,
		`
const result = "text".match(/a(b)c/)!;
const value = result[1];
`,
		`
const result = "text".match(/a(?<foo>b)c/)!;
const value = result.groups!.foo;
`,
		`
const result = "text".match(/a(?<foo>b)c/)! as RegExpMatchArray & { unknown: string };
const value = result.unknown;
`,
		`
const unknownText = {
    match(pattern: RegExp) {
        return "text".match(pattern)!;
    },
};
const result = unknownText.match(/a(?<foo>b)c/);
const value = result[1];
`,
		`
const result = "text".match(/a(?<foo>b)c/g)!;
const value = result[1];
`,
		`
const matches = "text".matchAll(/a(?<foo>b)c/g);
for (const match of matches) {
    const value = match.groups!.foo;
}
`,
		`
const matches = "text".matchAll(/a(b)c/g);
for (const match of matches) {
    const value = match[1];
}
`,
		`
const unknownText = {
    matchAll(pattern: RegExp) {
        return "text".matchAll(pattern);
    },
};
const matches = unknownText.matchAll(/a(?<foo>b)c/g);
for (const match of matches) {
    const value = match.groups!.foo;
}
`,
		`
const regex = /a(?<foo>b)c/;
let match: any;
while (match = regex.exec("text")) {
    const value = match[1];
}
`,
		`
const regex = /a(?<foo>b)c/;
let match: unknown[];
while (match = regex.exec("text") as any) {
    const value = match[1];
}
`,
		{
			code: `
const match = /(?<foo>test)/u.exec("text");
if (match) {
    /** @type {any} */ (match)[1];
}
`,
			fileName: "file.js",
			files: createRuleTesterTSConfig({
				allowJs: true,
				checkJs: true,
				noEmit: true,
			}),
		},
	],
});
