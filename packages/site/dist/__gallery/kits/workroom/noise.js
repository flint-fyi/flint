// Seeded noise for the pictures, which can repeat without a seam.
export function random(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

const ease = (value) => value * value * (3 - 2 * value);

// Smooth noise from 0 to 1, with `cells` bumps across `size` pixels.
export function lattice(seed, size, cellsX, cellsY = cellsX) {
	const next = random(seed);
	const values = Float32Array.from({ length: cellsX * cellsY }, next);
	return (x, y) => {
		const gridX = (x / size) * cellsX;
		const gridY = (y / size) * cellsY;
		const left = Math.floor(gridX);
		const top = Math.floor(gridY);
		const across = ease(gridX - left);
		const down = ease(gridY - top);
		const at = (column, row) => values[(((row % cellsY) + cellsY) % cellsY) * cellsX + (((column % cellsX) + cellsX) % cellsX)];
		const upper = at(left, top) * (1 - across) + at(left + 1, top) * across;
		const lower = at(left, top + 1) * (1 - across) + at(left + 1, top + 1) * across;
		return upper * (1 - down) + lower * down;
	};
}

export function pixels(width, height, color) {
	const canvas = new OffscreenCanvas(width, height);
	const context = canvas.getContext("2d");
	const image = context.createImageData(width, height);
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			image.data.set(color(x, y), (y * width + x) * 4);
		}
	}
	context.putImageData(image, 0, 0);
	return canvas;
}
