import { lattice, pixels } from "./noise.js";

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

// Chalk only catches on the raised threads of the cloth, so a stroke shows the twill it was drawn on.
function chalk([red, green, blue], seed) {
	const size = 320;
	const pressure = lattice(seed, size, 9);
	const patches = lattice(seed + 1, size, 38);
	const tooth = lattice(seed + 2, size, 138);
	const slubs = lattice(seed + 3, size, 56, 15);
	return () =>
		pixels(size, size, (x, y) => {
			const twill = 0.5 + 0.5 * Math.sin(((x + y + 5 * slubs(x, y)) / 8) * Math.PI * 2);
			const strength = 0.13 * twill + 0.36 * patches(x, y) + 0.5 * tooth(x, y) + 0.4 * pressure(x, y);
			return [red, green, blue, 255 * clamp((strength - 0.4) * 2.9, 0.04, 1)];
		});
}

// What a stroke leaves beside itself: loose specks, thinning out.
function dust([red, green, blue], seed) {
	const size = 320;
	const specks = lattice(seed, size, 150);
	const grit = lattice(seed + 1, size, 86);
	const drift = lattice(seed + 2, size, 20);
	return () => pixels(size, size, (x, y) => [red, green, blue, 255 * 0.62 * clamp((specks(x, y) * 0.55 + grit(x, y) * 0.55 + drift(x, y) * 0.25 - 0.8) * 3.4)]);
}

// Charcoal flannel: a twill weave under a brushed, slightly mottled nap.
function wool([red, green, blue], depth) {
	const size = 512;
	const melange = lattice(11, size, 170, 90);
	const fibers = lattice(12, size, 256);
	const slubs = lattice(13, size, 40, 12);
	const cloud = lattice(14, size, 9);
	return () =>
		pixels(size, size, (x, y) => {
			const twill = Math.sin(((x + y + 4 * slubs(x, y)) / 8) * Math.PI * 2);
			const shade = depth * (0.75 * twill * (0.4 + melange(x, y)) + 2.1 * (melange(x, y) - 0.5) + 1.7 * (fibers(x, y) - 0.5) + 0.35 * (cloud(x, y) - 0.5));
			return [red + shade, green + shade, blue + shade * 1.04, 255];
		});
}

export const pictures = {
	"chalk-blue": { alpha: 40, draw: chalk([140, 190, 246], 41), quality: 40 },
	"chalk-pink": { alpha: 40, draw: chalk([250, 150, 186], 51), quality: 40 },
	"chalk-white": { alpha: 40, draw: chalk([242, 241, 236], 31), quality: 40 },
	"dust-blue": { alpha: 30, draw: dust([140, 190, 246], 61), quality: 30 },
	"dust-pink": { alpha: 30, draw: dust([250, 150, 186], 71), quality: 30 },
	"dust-white": { alpha: 30, draw: dust([242, 241, 236], 81), quality: 30 },
	"wool": { draw: wool([46, 48, 54], 4.6), quality: 88 },
	"wool-under": { draw: wool([31, 32, 37], 3.4), quality: 88 },
};
