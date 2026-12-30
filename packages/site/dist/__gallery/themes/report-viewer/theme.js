import { fixes, isHome, markReports, tabList } from "../../kits/demo/kit.js";

if (isHome) {
	const viewer = document.querySelector("#viewer");
	const list = viewer.querySelector('[role="tablist"]');
	const at = viewer.querySelector("[data-at]");
	let current = 0;
	const { choose, tabs } = tabList(list, (tab, index) => {
		current = index;
		at.textContent = index + 1;
		const top = tab.offsetTop;
		if (top < list.scrollTop + 40) {
			list.scrollTop = top - 40;
		} else if (top + tab.offsetHeight > list.scrollTop + list.clientHeight) {
			list.scrollTop = top + tab.offsetHeight - list.clientHeight + 8;
		}
	});
	for (const button of viewer.querySelectorAll("[data-step]")) {
		button.addEventListener("click", () => choose(tabs[(current + Number(button.dataset.step) + tabs.length) % tabs.length]));
	}
	const presenters = [...viewer.querySelectorAll("[data-presenter]")];
	for (const button of presenters) {
		button.addEventListener("click", () => {
			viewer.dataset.presenterShown = button.dataset.presenter;
			for (const other of presenters) {
				other.setAttribute("aria-pressed", String(other === button));
			}
		});
	}
	fixes(document.querySelector("[data-fixes]"));
}
await markReports();
