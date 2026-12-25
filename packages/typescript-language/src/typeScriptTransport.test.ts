import { describe, expect, it } from "vitest";

import {
	getTypeScriptTransportFactory,
	registerTypeScriptTransport,
	type TypeScriptTransportFactory,
} from "./typeScriptTransport.ts";

const createFactory = (): TypeScriptTransportFactory => () => {
	throw new Error("Not called in these tests.");
};

describe(registerTypeScriptTransport, () => {
	it("returns the factory when it is registered", () => {
		const factory = createFactory();
		const unregister = registerTypeScriptTransport(factory);

		expect(getTypeScriptTransportFactory()).toBe(factory);

		unregister();

		expect(getTypeScriptTransportFactory()).toBeUndefined();
	});

	it("keeps a later factory when an earlier one is unregistered", () => {
		const unregisterEarlier = registerTypeScriptTransport(createFactory());
		const later = createFactory();
		const unregisterLater = registerTypeScriptTransport(later);

		unregisterEarlier();

		expect(getTypeScriptTransportFactory()).toBe(later);

		unregisterLater();
	});
});
