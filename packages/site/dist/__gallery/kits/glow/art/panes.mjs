// Sheets of color that slide past each other as the pointer crosses them. They're elements, so there's no canvas.
const lean = "skewX(-14deg)";

export default {
	plain: true,
	size: [1600, 1000],
	pull: 1.8,
	make(holder) {
		const panes = [...holder.children].map((pane) => ({ pane, reach: Number(getComputedStyle(pane).getPropertyValue("--reach")) || 0 }));
		return {
			draw({ influence, x }) {
				for (const { pane, reach } of panes) {
					const shift = ((x - 800) / 800) * reach * influence;
					pane.style.transform = Math.abs(shift) < 0.05 ? "" : `translateX(${shift.toFixed(2)}px) ${lean}`;
				}
			},
		};
	},
};
