// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
	PlaygroundSeparator,
	type PlaygroundSeparatorProps,
} from "./PlaygroundSeparator.tsx";

function renderSeparator(orientation: PlaygroundSeparatorProps["orientation"]) {
	const props = {
		label: "Resize editor",
		onReset: vi.fn(),
		onResize: vi.fn(),
		onResizeStart: vi.fn(),
		orientation,
		value: 54.6,
	};
	render(<PlaygroundSeparator {...props} />);

	return { ...props, separator: screen.getByRole("separator") };
}

describe(PlaygroundSeparator, () => {
	afterEach(cleanup);

	it("describes its rounded value", () => {
		const { separator } = renderSeparator("vertical");

		expect(separator.getAttribute("aria-label")).toBe("Resize editor");
		expect(separator.getAttribute("aria-valuenow")).toBe("55");
	});

	it.each([
		["vertical", "ArrowLeft", -24],
		["vertical", "ArrowRight", 24],
		["horizontal", "ArrowUp", -24],
		["horizontal", "ArrowDown", 24],
	] as const)(
		"resizes a %s separator with %s",
		(orientation, key, expectedDelta) => {
			const { onResize, onResizeStart, separator } =
				renderSeparator(orientation);

			fireEvent.keyDown(separator, { key });

			expect(onResizeStart).toHaveBeenCalledOnce();
			expect(onResize.mock.calls).toEqual([[expectedDelta]]);
		},
	);

	it("ignores arrow keys for the other orientation", () => {
		const { onResize, separator } = renderSeparator("vertical");

		fireEvent.keyDown(separator, { key: "ArrowUp" });

		expect(onResize).not.toHaveBeenCalled();
	});

	it("resizes only while being dragged", () => {
		const { onResize, onResizeStart, separator } = renderSeparator("vertical");
		separator.setPointerCapture = vi.fn();

		fireEvent.pointerMove(separator, { clientX: 50 });
		fireEvent.pointerDown(separator, { clientX: 100 });
		fireEvent.pointerMove(separator, { clientX: 130 });
		fireEvent.lostPointerCapture(separator);
		fireEvent.pointerMove(separator, { clientX: 160 });

		expect(onResizeStart).toHaveBeenCalledOnce();
		expect(onResize.mock.calls).toEqual([[30]]);
	});

	it("resets when double-clicked", () => {
		const { onReset, separator } = renderSeparator("vertical");

		fireEvent.doubleClick(separator);

		expect(onReset).toHaveBeenCalledOnce();
	});
});
