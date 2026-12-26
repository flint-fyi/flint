// A halftone screen as compact SVG paths: a rotated grid of dots whose size at each point comes from tone(x, y), 0 to 1.
export function halftone({ angle, box: [left, top, right, bottom], pitch, tone }) {
	const turn = (angle * Math.PI) / 180;
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);
	const middleX = (left + right) / 2;
	const middleY = (top + bottom) / 2;
	const reach = Math.ceil(Math.hypot(right - left, bottom - top) / 2 / pitch) + 1;
	const sizes = new Map();
	for (let row = -reach; row <= reach; row += 1) {
		for (let column = -reach; column <= reach; column += 1) {
			const x = middleX + (column * cos - row * sin) * pitch;
			const y = middleY + (column * sin + row * cos) * pitch;
			if (x < left || x > right || y < top || y > bottom) {
				continue;
			}
			const amount = Math.min(1, tone(x, y));
			if (amount <= 0.015) {
				continue;
			}
			// Dots touch at half tone and close up entirely at 1, as on a real screen.
			const width = (Math.round(Math.sqrt(amount) * 1.42 * pitch * 5) / 5).toFixed(1);
			sizes.set(width, `${sizes.get(width) ?? ""}M${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}h0`);
		}
	}
	return [...sizes].map(([width, d]) => `<path d="${d}" stroke-width="${width}"/>`).join("");
}

export const dots = (color, content, extra = "") => `<g stroke="${color}" stroke-linecap="round" fill="none" ${extra}>${content}</g>`;
