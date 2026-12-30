// Weaves darns onto a canvas: threads strung one way, then over and under the other way.
export function randomFrom(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

// Whether the weft lies on top where it crosses a warp.
export const weaves = {
	basket: (column, row) => (Math.floor(column / 2) + Math.floor(row / 2)) % 2 === 0,
	herringbone: (column, row) => ((Math.floor(column / 5) % 2 ? column : -column) + row + 40) % 4 < 2,
	plain: (column, row) => (column + row) % 2 === 0,
	satin: (column, row) => (column + row * 2) % 5 !== 0,
	twill: (column, row) => (column + row) % 4 < 2,
};

// One piece of thread, from where it comes up to where it goes down.
export function piece(context, x, y, length, thickness, color, vertical) {
	const [width, height] = vertical ? [thickness, length] : [length, thickness];
	context.fillStyle = color;
	context.beginPath();
	context.roundRect(x, y, width, height, thickness * 0.42);
	context.fill();
	context.fillStyle = "rgb(0 0 0 / 0.2)";
	if (vertical) {
		context.fillRect(x + thickness * 0.8, y + thickness * 0.3, thickness * 0.2, length - thickness * 0.6);
	} else {
		context.fillRect(x + thickness * 0.3, y + thickness * 0.8, length - thickness * 0.6, thickness * 0.2);
	}
	context.fillStyle = "rgb(255 255 255 / 0.3)";
	if (vertical) {
		context.fillRect(x + thickness * 0.22, y + thickness * 0.4, thickness * 0.2, length - thickness * 0.8);
	} else {
		context.fillRect(x + thickness * 0.4, y + thickness * 0.22, length - thickness * 0.8, thickness * 0.2);
	}
}

// Where a warp and a weft cross: whichever is underneath first, then the one on top.
export function crossing(context, x, y, pitch, warp, weft, weftOver) {
	const thread = pitch * 0.9;
	const gap = (pitch - thread) / 2;
	const reach = pitch * 1.16;
	const start = (pitch - reach) / 2;
	if (weftOver) {
		piece(context, x + gap, y + start, reach, thread, warp, true);
		context.fillStyle = "rgb(0 0 0 / 0.16)";
		context.fillRect(x, y, pitch, pitch);
		piece(context, x + start, y + gap, reach, thread, weft, false);
	} else {
		piece(context, x + start, y + gap, reach, thread, weft, false);
		context.fillStyle = "rgb(0 0 0 / 0.16)";
		context.fillRect(x, y, pitch, pitch);
		piece(context, x + gap, y + start, reach, thread, warp, true);
	}
}

// A darn with its thread ends run into the cloth around it, which is what makes the shape of a cross.
export function drawDarn(context, { centerX, centerY, count, pitch, seed, warps, wefts, weave, arm = 4 }) {
	const random = randomFrom(seed);
	const left = centerX - (count * pitch) / 2;
	const top = centerY - (count * pitch) / 2;
	const thread = pitch * 0.9;
	const gap = (pitch - thread) / 2;
	for (let index = 0; index < count; index += 1) {
		for (const vertical of [true, false]) {
			const color = vertical ? warps[index % warps.length] : wefts[index % wefts.length];
			for (const side of [-1, 1]) {
				const ends = arm - 1 + Math.floor(random() * 2.6);
				for (let step = index % 2; step < ends; step += 2) {
					const along = side < 0 ? -(step + 1) * pitch : (count + step) * pitch;
					const length = pitch * (0.86 + random() * 0.2);
					if (vertical) {
						piece(context, left + index * pitch + gap, top + along, length, thread, color, true);
					} else {
						piece(context, left + along, top + index * pitch + gap, length, thread, color, false);
					}
				}
			}
		}
	}
	for (let row = 0; row < count; row += 1) {
		for (let column = 0; column < count; column += 1) {
			crossing(context, left + column * pitch, top + row * pitch, pitch, warps[column % warps.length], wefts[row % wefts.length], weave(column, row));
		}
	}
}
