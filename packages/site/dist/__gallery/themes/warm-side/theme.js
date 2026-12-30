const root = document.documentElement;
const { reduced } = globalThis.gallery;
const page = document.querySelector(".page");
const header = document.querySelector("header.header");

// Lets a long rule name break between its words.
const title = document.querySelector(".main-pane h1:not(.flint-display)");
if (title && title.children.length === 0 && !/\s/.test(title.textContent)) {
	title.innerHTML = title.textContent.replace(/[&<]/g, "").replace(/(?<=[a-z])(?=[A-Z])/g, "<wbr>");
}

// The header's own copy of the fade, which slides so it's always as warm as the page behind it.
const sky = document.createElement("div");
sky.className = "sky";
const strip = document.createElement("i");
sky.append(strip);
header.append(sky);
const links = [...document.querySelectorAll("starlight-toc a")];
links[0]?.classList.add("first");
links.at(-1)?.classList.add("last");
const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
const follow = !CSS.supports("animation-timeline: scroll()");
let end = 0;
const slide = () => {
	strip.style.transform = `translateY(${(end * scrollY) / Math.max(1, root.scrollHeight - innerHeight)}px)`;
};
const level = () => {
	const height = page.offsetHeight;
	const length = Math.min(4000, height);
	const tops = headings.map((heading) => (heading ? heading.getBoundingClientRect().top + scrollY : 0));
	end = -((height - innerHeight) / height) * length;
	strip.style.setProperty("--sky", `${length}px`);
	strip.style.setProperty("--sky-end", `${end.toFixed(1)}px`);
	for (const [index, link] of links.entries()) {
		link.style.setProperty("--at", `${((tops[index] / height) * 100).toFixed(1)}%`);
	}
	if (follow) {
		slide();
	}
};
new ResizeObserver(level).observe(page);
addEventListener("resize", level);
if (follow) {
	addEventListener("scroll", slide, { passive: true });
}

// Incorrect is cold and Correct is warm.
for (const tab of document.querySelectorAll(".sl-markdown-content [role=tab]")) {
	const [, kind] = /^\s*([❌✅])/u.exec(tab.textContent) ?? [];
	if (!kind) {
		continue;
	}
	tab.innerHTML = tab.innerHTML.replace(/[❌✅]\s*/u, "");
	tab.dataset.kind = kind === "❌" ? "cold" : "warm";
	document.getElementById(tab.hash.slice(1))?.setAttribute("data-kind", tab.dataset.kind);
}

const sidebar = document.querySelector("#starlight__sidebar, .sidebar-pane");
let glow;
if (sidebar) {
	const hearth = document.createElement("div");
	hearth.className = "hearth print:hidden";
	glow = document.createElement("i");
	hearth.append(glow);
	page.prepend(hearth);
}

if (!reduced && matchMedia("(hover: hover)").matches) {
	// Links hold a little heat after you've touched them. It spreads from the pointer.
	const layers = new Map();
	const warm = new Map();
	const layerFor = (host) => {
		let layer = layers.get(host);
		if (!layer) {
			layer = document.createElement("div");
			layer.className = "prints";
			layer.setAttribute("aria-hidden", "true");
			host.prepend(layer);
			layers.set(host, layer);
		}
		return layer;
	};
	const press = (link, x) => {
		const host = link.closest(".sidebar-content, .right-sidebar-panel, .main-pane, header.header");
		if (!host) {
			return;
		}
		const layer = layerFor(host);
		const bounds = layer.getBoundingClientRect();
		const over = link.matches(".sl-link-button") ? 4 : -2;
		const prints = [...link.getClientRects()]
			.filter(({ width }) => width > 2)
			.map((box) => {
				const print = document.createElement("div");
				print.className = "print";
				const styles = {
					"--from": `${Math.max(0, Math.min(box.width, x - box.left)).toFixed(0)}px`,
					"--tall": `${box.height + over * 2}px`,
					"--wide": `${box.width + 8}px`,
					"--x": `${box.left - bounds.left - 4}px`,
					"--y": `${box.top - bounds.top - over}px`,
				};
				for (const [name, value] of Object.entries(styles)) {
					print.style.setProperty(name, value);
				}
				return print;
			});
		if (prints.length === 0) {
			return;
		}
		layer.append(...prints);
		warm.set(link, prints);
		// Settles the cold starting point, so warming up is a change from it.
		void layer.offsetWidth;
		prints[0].addEventListener("transitionend", ({ propertyName }) => {
			if (propertyName !== "opacity" || prints[0].classList.contains("hot")) {
				return;
			}
			for (const print of prints) {
				print.remove();
			}
			warm.delete(link);
		});
	};
	// The marks are where the links were, so they go when the page is laid out anew.
	let laidOut = innerWidth;
	addEventListener("resize", () => {
		if (innerWidth === laidOut) {
			return;
		}
		laidOut = innerWidth;
		for (const layer of layers.values()) {
			layer.replaceChildren();
		}
		warm.clear();
	});
	let held;
	let timer;
	let x = 0;
	let y = 0;
	document.addEventListener("pointerover", (event) => {
		const link = event.target.closest?.("a") ?? undefined;
		if (link === held) {
			return;
		}
		clearTimeout(timer);
		for (const print of warm.get(held) ?? []) {
			print.classList.remove("hot");
		}
		held = link;
		if (!link) {
			return;
		}
		timer = setTimeout(() => {
			if (!warm.has(link)) {
				press(link, x);
			}
			for (const print of warm.get(link) ?? []) {
				print.classList.add("hot");
			}
		}, 230);
	});

	const hero = document.querySelector(".hero");
	const content = sidebar?.querySelector(".sidebar-content");
	const edge = sidebar?.getBoundingClientRect().right ?? 0;
	const heroBottom = hero ? hero.getBoundingClientRect().bottom + scrollY : 0;
	let sun;
	if (hero) {
		const light = document.createElement("div");
		light.className = "sunlight";
		light.setAttribute("aria-hidden", "true");
		sun = document.createElement("i");
		light.append(sun);
		document.querySelector(".main-pane").prepend(light);
	}
	const below = header.offsetHeight;
	// Each glow follows an aim that eases too, so nothing starts or stops at full speed.
	let aim = 0;
	let awayFor = 0;
	let height = innerHeight * 0.55;
	let last = 0;
	let linger = 0;
	let nearFor = 0;
	let running = false;
	let shine = 0;
	let sunX;
	let sunY;
	let speedX = 0;
	let speedY = 0;
	let warmth = 0.65;
	let warmthAim = 0.65;

	const warmSidebar = (elapsed, ease) => {
		const near = Math.max(0, Math.min(1, 1 - (x - edge) / 260));
		nearFor = near > 0 ? nearFor + elapsed : 0;
		awayFor = near > 0 ? 0 : awayFor + elapsed;
		// It answers after a moment, and only cools once you've been reading for a while.
		const target = nearFor > 0.22 ? near : awayFor > 1.6 ? 0 : warmthAim;
		warmthAim += (target - warmthAim) * ease(0.5);
		warmth += (warmthAim - warmth) * ease(warmthAim > warmth ? 0.7 : 1.5);
		height += (y - height) * ease(1.5) * near;
		glow.style.opacity = (0.1 + warmth * 0.9).toFixed(3);
		glow.style.transform = `translateY(${height.toFixed(1)}px)`;
		content.style.opacity = (0.8 + Math.min(1, warmth / 0.65) * 0.2).toFixed(3);
		return Math.abs(target - warmth) > 0.004 || (near > 0 ? nearFor < 0.4 || Math.abs(y - height) > 0.5 : awayFor < 1.7);
	};
	const moveSun = (elapsed, ease) => {
		const targetY = y + scrollY - below;
		const inside = y > 0 && y + scrollY < heroBottom;
		linger = inside ? linger + elapsed : 0;
		if (shine < 0.02 && inside) {
			sunX = x;
			sunY = targetY;
			speedX = 0;
			speedY = 0;
		}
		const target = linger > 0.25 ? 0.45 + 0.55 * (1 - Math.exp(-linger / 5)) : inside ? aim : 0;
		aim += (target - aim) * ease(0.7);
		shine += (aim - shine) * ease(aim > shine ? 1.4 : 2);
		if (sunX === undefined) {
			return inside;
		}
		const distance = Math.hypot(x - sunX, targetY - sunY);
		const pace = Math.min(1 / 1.6, 340 / Math.max(1, distance));
		speedX += ((x - sunX) * pace - speedX) * ease(0.4);
		speedY += ((targetY - sunY) * pace - speedY) * ease(0.4);
		sunX += speedX * elapsed;
		sunY += speedY * elapsed;
		sun.style.opacity = shine.toFixed(3);
		sun.style.transform = `translate(${(sunX - 550).toFixed(1)}px, ${(sunY - 550).toFixed(1)}px) scale(${(0.55 + shine * 0.5).toFixed(3)})`;
		return inside ? linger < 0.4 || target - shine > 0.01 || distance > 1 : shine > 0.004;
	};
	const frame = (now) => {
		const elapsed = Math.max(0, Math.min(0.05, (now - last) / 1000));
		last = now;
		const ease = (time) => 1 - Math.exp(-elapsed / time);
		let busy = false;
		if (content) {
			busy = warmSidebar(elapsed, ease);
		}
		if (sun) {
			busy = moveSun(elapsed, ease) || busy;
		}
		running = busy && !document.hidden;
		if (running) {
			requestAnimationFrame(frame);
		}
	};
	if (content || sun) {
		document.addEventListener(
			"pointermove",
			(event) => {
				x = event.clientX;
				y = event.clientY;
				if (!running) {
					running = true;
					last = performance.now();
					requestAnimationFrame(frame);
				}
			},
			{ passive: true },
		);
	}
}
