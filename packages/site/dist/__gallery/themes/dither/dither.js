// Ordered dither. The picture is one small gray image; everything you see is dots drawn from it.
const order = [0];
for (let size = 1; size < 8; size *= 2) {
	const last = [...order];
	order.length = 0;
	for (let y = 0; y < size * 2; y += 1) {
		for (let x = 0; x < size * 2; x += 1) {
			order.push(last[(y % size) * size + (x % size)] * 4 + [0, 2, 3, 1][(y >= size) * 2 + (x >= size)]);
		}
	}
}
export const thresholds = order.map((rank) => (rank + 0.5) / 64);

const rgb = (color) => [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));

// Fills a canvas that has one pixel for each dot. `tone(x, y)` is 0 for no dots to 1 for solid.
export function dots(canvas, ink, tone) {
	const { height, width } = canvas;
	const pen = canvas.getContext("2d");
	const image = pen.createImageData(width, height);
	const [red, green, blue] = rgb(ink);
	const pixels = new Uint32Array(image.data.buffer);
	const color = ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			if (tone(x, y) > thresholds[(y & 7) * 8 + (x & 7)]) {
				pixels[y * width + x] = color;
			}
		}
	}
	pen.putImageData(image, 0, 0);
}

export const cell = 3;

// Where the picture goes in a box: it covers it, and keeps the stone in view.
export function place(width, height, image, { focus = 0.7, from = 0.7 } = {}) {
	const scale = Math.max(width / image.width, height / image.height);
	const [w, h] = [image.width * scale, image.height * scale];
	return { h, w, x: Math.min(0, Math.max(width - w, width * from - w * focus)), y: height - h };
}

export function drawPicture(canvas, image, { clear = () => 1, height, ink, mode, spot, width }) {
	canvas.width = Math.ceil(width / cell);
	canvas.height = Math.ceil(height / cell);
	canvas.style.width = `${canvas.width * cell}px`;
	canvas.style.height = `${canvas.height * cell}px`;
	const small = document.createElement("canvas");
	small.width = canvas.width;
	small.height = canvas.height;
	const pen = small.getContext("2d", { willReadFrequently: true });
	pen.imageSmoothingQuality = "high";
	pen.drawImage(image, spot.x / cell, spot.y / cell, spot.w / cell, spot.h / cell);
	const { data } = pen.getImageData(0, 0, small.width, small.height);
	const light = mode === "light";
	dots(canvas, ink, (x, y) => {
		const at = (y * small.width + x) * 4;
		const tone = data[at] / 255;
		return data[at + 3] < 255 ? 0 : (light ? 1 - tone : tone) * clear(x * cell, y * cell);
	});
}
