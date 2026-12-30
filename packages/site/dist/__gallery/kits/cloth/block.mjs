// Pieces a quilt block out of half-square triangles, the same way every time for the same name.
export const colors = ["bottle", "brick", "mustard", "wash", "plum", "calico"];

function randomFrom(name) {
	let state = 2166136261;
	for (const character of name) {
		state = Math.imul(state ^ character.codePointAt(0), 16777619);
	}
	return () => {
		state = Math.imul(state ^ (state >>> 15), 2246822507);
		state = Math.imul(state ^ (state >>> 13), 3266489909);
		return ((state ^= state >>> 16) >>> 0) / 4294967296;
	};
}

const unit = 10;

// One quarter of the block, turned four times around its center.
export function blockShapes(name, palette) {
	const random = randomFrom(name);
	const pick = (list) => list[Math.floor(random() * list.length)];
	const pool = [...(palette ?? colors.slice(0, 5))];
	for (let index = pool.length - 1; index > 0; index -= 1) {
		const other = Math.floor(random() * (index + 1));
		[pool[index], pool[other]] = [pool[other], pool[index]];
	}
	const [main, second, accent] = pool;
	const ground = random() < 0.72 ? "calico" : pool[3] ?? "calico";
	const quarter = [];
	for (let row = 0; row < 3; row += 1) {
		for (let column = 0; column < 3; column += 1) {
			const center = row === 2 && column === 2;
			const corner = row === 0 && column === 0;
			const color = center ? accent : corner ? pick([main, second]) : pick([main, main, second, ground]);
			quarter.push({ color, column, row, turn: center ? 4 : Math.floor(random() * (corner ? 4 : 5.6)) });
		}
	}
	const shapes = [`<rect class="q-${ground}" width="60" height="60"/>`];
	for (const angle of [0, 90, 180, 270]) {
		const pieces = quarter.map(({ color, column, row, turn }) => {
			const x = column * unit;
			const y = row * unit;
			const corners = [[x, y], [x + unit, y], [x + unit, y + unit], [x, y + unit]];
			const points = turn >= 4 ? corners : corners.filter((_, index) => index !== turn);
			return `<path class="q-${color}" d="M${points.map((point) => point.join(" ")).join("L")}Z"/>`;
		});
		shapes.push(`<g transform="rotate(${angle} 30 30)">${pieces.join("")}</g>`);
	}
	return shapes.join("");
}

export const block = (name, palette) =>
	`<svg aria-hidden="true" viewBox="0 0 60 60">${blockShapes(name, palette)}</svg>`;
