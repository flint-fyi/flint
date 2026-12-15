import { nodeRuleTester } from "../ruleTester.ts";
import rule from "./hookDuplicates.ts";

nodeRuleTester.describe(rule, {
	invalid: [
		{
			code: `
beforeEach(() => {});
beforeEach(() => {});
`,
			snapshot: `
beforeEach(() => {});
beforeEach(() => {});
~~~~~~~~~~
This hook is already declared in the same scope.
`,
		},
		{
			code: `
describe('example', () => {
  afterAll(() => {});
  test('first', () => {});
  afterAll(() => {});
});
`,
			snapshot: `
describe('example', () => {
  afterAll(() => {});
  test('first', () => {});
  afterAll(() => {});
  ~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe('example', () => {
  beforeEach(() => {});
  beforeEach(() => {});
  beforeEach(() => {});
});
`,
			snapshot: `
describe('example', () => {
  beforeEach(() => {});
  beforeEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
  beforeEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe('example', () => {
  beforeEach(() => {});
  afterEach(() => {});
  afterEach(() => {});
  beforeEach(() => {});
});
`,
			snapshot: `
describe('example', () => {
  beforeEach(() => {});
  afterEach(() => {});
  afterEach(() => {});
  ~~~~~~~~~
  This hook is already declared in the same scope.
  beforeEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe('outer', () => {
  beforeEach(() => {});

  describe('inner', () => {
    beforeEach(() => {});
    beforeEach(() => {});
  });
});
`,
			snapshot: `
describe('outer', () => {
  beforeEach(() => {});

  describe('inner', () => {
    beforeEach(() => {});
    beforeEach(() => {});
    ~~~~~~~~~~
    This hook is already declared in the same scope.
  });
});
`,
		},
		{
			code: `
describe('first', () => {
  beforeAll(() => {});
});

describe('second', () => {
  beforeAll(() => {});
  beforeAll(() => {});
});
`,
			snapshot: `
describe('first', () => {
  beforeAll(() => {});
});

describe('second', () => {
  beforeAll(() => {});
  beforeAll(() => {});
  ~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe('outer', () => {
  describe('inner', () => {
    beforeEach(() => {});
  });

  beforeEach(() => {});
  beforeEach(() => {});
});
`,
			snapshot: `
describe('outer', () => {
  describe('inner', () => {
    beforeEach(() => {});
  });

  beforeEach(() => {});
  beforeEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
test('example', () => {
  beforeEach(() => {});
  beforeEach(() => {});
});
`,
			snapshot: `
test('example', () => {
  beforeEach(() => {});
  beforeEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe.each([1, 2])('example %s', () => {
  beforeEach(() => {});
  beforeEach(() => {});
});
`,
			snapshot: `
describe.each([1, 2])('example %s', () => {
  beforeEach(() => {});
  beforeEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe.skip('example', () => {
  afterEach(() => {});
  afterEach(() => {});
});
`,
			snapshot: `
describe.skip('example', () => {
  afterEach(() => {});
  afterEach(() => {});
  ~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
suite('example', () => {
  beforeAll(() => {});
  beforeAll(() => {});
});
`,
			snapshot: `
suite('example', () => {
  beforeAll(() => {});
  beforeAll(() => {});
  ~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
beforeEach(() => {});

describe.each([1, 2])('example %s', () => {
  beforeEach(() => {});
});

beforeEach(() => {});
`,
			snapshot: `
beforeEach(() => {});

describe.each([1, 2])('example %s', () => {
  beforeEach(() => {});
});

beforeEach(() => {});
~~~~~~~~~~
This hook is already declared in the same scope.
`,
		},
		{
			code: `
describe('example', () => {
  aroundEach(() => {});
  aroundEach(() => {});
});
`,
			snapshot: `
describe('example', () => {
  aroundEach(() => {});
  aroundEach(() => {});
  ~~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
		{
			code: `
describe('example', () => {
  aroundAll(() => {});
  aroundAll(() => {});
});
`,
			snapshot: `
describe('example', () => {
  aroundAll(() => {});
  aroundAll(() => {});
  ~~~~~~~~~
  This hook is already declared in the same scope.
});
`,
		},
	],
	valid: [
		`
describe('example', () => {
  test('first', () => {});
});
`,
		`
describe('example', () => {
  beforeEach(() => {});
  afterEach(() => {});
});
`,
		`
describe('example', () => {
  beforeAll(() => {});
  beforeEach(() => {});
  afterEach(() => {});
  afterAll(() => {});
});
`,
		`
beforeEach(() => {});

describe('example', () => {
  beforeEach(() => {});
});
`,
		`
describe('outer', () => {
  beforeEach(() => {});

  describe('inner', () => {
    beforeEach(() => {});
  });
});
`,
		`
describe('first', () => {
  beforeAll(() => {});
});

describe('second', () => {
  beforeAll(() => {});
});
`,
		`
describe('outer', () => {
  describe('inner', () => {
    beforeEach(() => {});
  });

  beforeEach(() => {});
});
`,
		`
test('example', () => {
  beforeEach(() => {});
});
`,
		`
describe.each([1, 2])('example %s', () => {
  beforeEach(() => {});
});

describe.each([1, 2])('other %s', () => {
  beforeEach(() => {});
});
`,
	],
});
