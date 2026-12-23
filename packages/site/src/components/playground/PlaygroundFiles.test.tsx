// @vitest-environment happy-dom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PlaygroundFiles } from "./PlaygroundFiles.tsx";

function renderFiles(fileNames = ["index.ts", "data.json"]) {
	const handlers = {
		onAdd: vi.fn(),
		onDelete: vi.fn(),
		onRename: vi.fn(),
		onSelect: vi.fn(),
	};
	render(
		<PlaygroundFiles
			activeFileName={fileNames[0]}
			files={fileNames.map((name) => ({ code: "", name }))}
			icons={{}}
			{...handlers}
		/>,
	);

	return handlers;
}

function startAdding(value: string): HTMLElement {
	fireEvent.click(screen.getByRole("button", { name: "New file" }));
	const input = screen.getByLabelText("New file name");
	fireEvent.change(input, { target: { value } });

	return input;
}

describe(PlaygroundFiles, () => {
	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("marks the active file and selects others when clicked", () => {
		const { onSelect } = renderFiles();

		expect(
			screen
				.getByText("index.ts")
				.closest("button")
				?.getAttribute("aria-current"),
		).toBe("true");

		fireEvent.click(screen.getByText("data.json"));

		expect(onSelect.mock.calls).toEqual([["data.json"]]);
	});

	it("deletes a file", () => {
		const { onDelete } = renderFiles();

		fireEvent.click(screen.getByRole("button", { name: "Delete data.json" }));

		expect(onDelete.mock.calls).toEqual([["data.json"]]);
	});

	it("doesn't allow deleting the only file", () => {
		renderFiles(["index.ts"]);

		expect(screen.queryByRole("button", { name: /^Delete/ })).toBeNull();
	});

	it("adds a file with a trimmed name once when submitted and then blurred", () => {
		const { onAdd } = renderFiles();
		const input = startAdding(" other.ts ");
		const form = input.closest("form");
		if (!form) {
			throw new Error("Expected the input to be inside a form.");
		}

		fireEvent.submit(form);
		fireEvent.blur(input);

		expect(onAdd.mock.calls).toEqual([["other.ts"]]);
		expect(screen.queryByLabelText("New file name")).toBeNull();
	});

	it("shows an error instead of adding a file with a taken name", () => {
		const { onAdd } = renderFiles();
		const input = startAdding("index.ts");
		const form = input.closest("form");
		if (!form) {
			throw new Error("Expected the input to be inside a form.");
		}

		expect(input.getAttribute("aria-invalid")).toBe("false");

		fireEvent.submit(form);

		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(onAdd).not.toHaveBeenCalled();
	});

	it("shows an error once typing an invalid name pauses", () => {
		vi.useFakeTimers();
		renderFiles();
		const input = startAdding("index.ts");
		act(() => {
			vi.advanceTimersByTime(500);
		});

		expect(input.getAttribute("aria-invalid")).toBe("true");
	});

	it("discards an invalid name when blurred", () => {
		const { onAdd } = renderFiles();

		fireEvent.blur(startAdding("index.ts"));

		expect(onAdd).not.toHaveBeenCalled();
		expect(screen.queryByLabelText("New file name")).toBeNull();
	});

	it("renames a file when blurred", () => {
		const { onRename } = renderFiles();
		fireEvent.click(screen.getByRole("button", { name: "Rename index.ts" }));
		const input = screen.getByLabelText("Rename index.ts");

		fireEvent.change(input, { target: { value: "main.ts" } });
		fireEvent.blur(input);

		expect(onRename.mock.calls).toEqual([["index.ts", "main.ts"]]);
	});

	it("cancels renaming when Escape is pressed", () => {
		const { onRename } = renderFiles();
		fireEvent.click(screen.getByRole("button", { name: "Rename index.ts" }));
		const input = screen.getByLabelText("Rename index.ts");

		fireEvent.change(input, { target: { value: "main.ts" } });
		fireEvent.keyDown(input, { key: "Escape" });

		expect(onRename).not.toHaveBeenCalled();
		expect(screen.getByText("index.ts")).toBeDefined();
	});
});
