const root = document.documentElement;
const { reduced } = globalThis.gallery;
const light = globalThis.gallery.mode === "light";
const header = document.querySelector("header.header");
const steel = document.createElement("div");
steel.className = "steel";
header.append(steel);

// Lets a long rule name break between its words.
const title = document.querySelector(".main-pane h1:not(.flint-display)");
if (title && title.children.length === 0 && !/\s/.test(title.textContent)) {
	title.innerHTML = title.textContent.replace(/[&<]/g, "").replace(/(?<=[a-z])(?=[A-Z])/g, "<wbr>");
}

// The contents: one span of steel for each section, as long as the section is, tempered as far as you've read.
const contents = [...document.querySelectorAll("starlight-toc a")];
if (contents.length > 1) {
	const temper = document.createElement("div");
	temper.className = "temper";
	steel.append(temper);
	const ruler = document.createElement("nav");
	ruler.className = "ruler print:hidden";
	ruler.setAttribute("aria-label", "On this page");
	const depthOf = (link) => Number(link.parentElement.style.getPropertyValue("--depth"));
	const sections = [];
	for (const link of contents) {
		const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
		if (!heading) {
			continue;
		}
		const notch = document.createElement("i");
		notch.className = "notch";
		if (depthOf(link) > 0) {
			notch.classList.add("minor");
			sections.at(-1)?.minors.push({ heading, notch });
			steel.append(notch);
			continue;
		}
		const label = document.createElement("a");
		label.href = link.hash;
		label.textContent = link.textContent.trim();
		label.title = label.textContent;
		// When they don't all fit, the longest names give way first.
		label.style.setProperty("--extra", String(Math.max(0, label.textContent.length - 11) ** 2));
		ruler.append(label);
		steel.append(notch);
		sections.push({ heading, label, minors: [], notch });
	}
	header.append(ruler);

	const wide = matchMedia("(width >= 72rem)");
	const body = document.querySelector(".sl-markdown-content");
	let stops = [];
	let width = 1;
	let current;
	const place = () => {
		// You're reading just under the header, until the last screenful, when that line sinks to the bottom.
		const bottom = root.scrollHeight - innerHeight;
		const last = Math.min(innerHeight, bottom);
		const sunk = Math.max(0, scrollY - bottom + last) / Math.max(1, last);
		const read = scrollY + sunk * (stops.at(-1).top - bottom);
		const index = Math.min(stops.length - 2, Math.max(0, stops.findLastIndex((stop) => stop.top <= read)));
		const from = stops[index];
		const to = stops[index + 1];
		const x = from.x + ((to.x - from.x) * Math.min(1, (read - from.top) / Math.max(1, to.top - from.top)));
		temper.style.transform = `translateX(${(Math.min(x, width) - width).toFixed(1)}px)`;
		if (current !== index) {
			sections[current]?.label.removeAttribute("aria-current");
			sections[index].label.setAttribute("aria-current", "true");
			current = index;
		}
	};
	const measure = () => {
		width = innerWidth;
		const offset = scrollY;
		const under = header.offsetHeight + 48;
		const tops = sections.map(({ heading }, index) => (index === 0 ? 0 : heading.getBoundingClientRect().top + offset - under));
		const minorTops = sections.map(({ minors }) => minors.map(({ heading }) => heading.getBoundingClientRect().top + offset - under));
		const end = body.getBoundingClientRect().bottom + offset - under;
		for (const [index, { label }] of sections.entries()) {
			label.style.setProperty("--length", String(Math.round(Math.sqrt(Math.max(1, (tops[index + 1] ?? end) - tops[index])))));
		}
		const lefts = wide.matches
			? sections.map(({ label }) => label.getBoundingClientRect().left)
			: tops.map((top) => (top / end) * width);
		stops = [...sections.map((_, index) => ({ top: tops[index], x: index === 0 ? 0 : lefts[index] })), { top: end, x: width }];
		for (const [index, { minors, notch }] of sections.entries()) {
			notch.style.transform = `translateX(${lefts[index].toFixed(1)}px)`;
			const span = stops[index + 1].top - stops[index].top;
			for (const [minorIndex, minor] of minors.entries()) {
				const share = (minorTops[index][minorIndex] - stops[index].top) / span;
				minor.notch.style.transform = `translateX(${(lefts[index] + (stops[index + 1].x - lefts[index]) * share).toFixed(1)}px)`;
			}
		}
		place();
	};
	measure();
	addEventListener("scroll", place, { passive: true });
	addEventListener("resize", measure);
	new ResizeObserver(measure).observe(body);
	document.fonts.ready.then(measure);
}

// Changing tabs strikes one spark, which lands on the tab you picked.
for (const tabs of document.querySelectorAll("starlight-tabs")) {
	for (const tab of tabs.querySelectorAll("[role=tab]")) {
		if (/^\s*[❌✅]/u.test(tab.textContent)) {
			tab.innerHTML = tab.innerHTML.replace(/[❌✅]\s*/u, "");
		}
	}
	const list = tabs.querySelector("[role=tablist]");
	if (reduced || tabs.closest("[hidden], .not-content")) {
		continue;
	}
	tabs.style.cssText = "display: flow-root; position: relative";
	let selected = list.querySelector("[aria-selected=true]");
	new MutationObserver(() => {
		const next = list.querySelector("[aria-selected=true]");
		if (!next || next === selected) {
			return;
		}
		const bounds = tabs.getBoundingClientRect();
		const from = selected.getBoundingClientRect();
		const to = next.getBoundingClientRect();
		const forward = to.left > from.left;
		selected = next;
		const start = (forward ? from.right : from.left) - bounds.left;
		const landing = to.left + to.width * (forward ? 0.45 : 0.55) - bounds.left;
		const rest = landing + (forward ? 1 : -1) * 16;
		const floor = to.bottom - bounds.top - 5;
		const spark = document.createElement("div");
		spark.className = "struck";
		spark.innerHTML = "<div><i></i></div>";
		tabs.append(spark);
		const [up, down] = ["cubic-bezier(.33,.67,.67,1)", "cubic-bezier(.33,0,.67,.33)"];
		const timing = { duration: 1500, fill: "both" };
		spark.animate(
			[
				{ transform: `translateX(${start}px)`, easing: "linear" },
				{ offset: 0.56, transform: `translateX(${landing}px)`, easing: "linear" },
				{ transform: `translateX(${rest}px)` },
			],
			timing,
		);
		spark.firstChild
			.animate(
				[
					{ opacity: 1, transform: `translateY(${floor}px)`, easing: up },
					{ offset: 0.28, opacity: 1, transform: `translateY(${floor - 40}px)`, easing: down },
					{ offset: 0.56, opacity: 1, transform: `translateY(${floor}px)`, easing: up },
					{ offset: 0.66, opacity: 0.9, transform: `translateY(${floor - 5}px)`, easing: down },
					{ offset: 0.76, opacity: 0.75, transform: `translateY(${floor}px)` },
					{ opacity: 0, transform: `translateY(${floor}px)` },
				],
				timing,
			)
			.finished.then(() => spark.remove());
	}).observe(list, { attributeFilter: ["aria-selected"], subtree: true });
}

if (!reduced && matchMedia("(hover: hover)").matches) {
	const target = document.querySelector(".main-pane h1");
	const mark = document.querySelector(".hero .mark");
	const RATIO = Math.min(1.5, devicePixelRatio);
	const ABOVE = 26;
	const GRAVITY = 430;
	const MASK = 2;
	const COLORS = light
		? ["#ffb545", "#f9811f", "#e25d12", "#b93f0c", "#8a3312"]
		: ["#fff3d2", "#ffd07a", "#ff9d3f", "#ef6820", "#a8401a"];
	let canvas;
	let pen;
	let glow;
	let solid;
	let sparks = [];
	let top = 0;
	let height = 0;
	let width = 0;
	let edge = 0;
	let running = false;
	let last = 0;
	let heat = 0;
	let owed = 0;
	let lit = 0;
	let drawn = false;
	let contact;

	const makeGlow = () => {
		glow = document.createElement("canvas");
		glow.width = glow.height = 48;
		const glowPen = glow.getContext("2d");
		const gradient = glowPen.createRadialGradient(24, 24, 0, 24, 24, 24);
		const [near, middle] = light ? ["rgb(255 170 60 / .75)", "rgb(240 110 25 / .22)"] : ["rgb(255 190 95 / .7)", "rgb(255 130 40 / .2)"];
		gradient.addColorStop(0, near);
		gradient.addColorStop(0.35, middle);
		gradient.addColorStop(1, "rgb(255 120 30 / 0)");
		glowPen.fillStyle = gradient;
		glowPen.fillRect(0, 0, 48, 48);
	};

	// Draws the headline's letters where the page has them, so sparks land on the letters and not on a box.
	const makeSolid = () => {
		const bounds = target.getBoundingClientRect();
		const style = getComputedStyle(target);
		const range = document.createRange();
		const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
		const letters = [];
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			for (let index = 0; index < node.length; index += 1) {
				if (node.data[index].trim() === "") {
					continue;
				}
				range.setStart(node, index);
				range.setEnd(node, index + 1);
				const box = range.getBoundingClientRect();
				letters.push({ letter: node.data[index], x: box.left - bounds.left, y: (box.top + box.bottom) / 2 - bounds.top });
			}
		}
		const image = document.createElement("canvas");
		image.width = Math.ceil(bounds.width / MASK);
		image.height = Math.ceil((bounds.height + 20) / MASK);
		const imagePen = image.getContext("2d", { willReadFrequently: true });
		imagePen.scale(1 / MASK, 1 / MASK);
		imagePen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
		imagePen.fontStretch = "expanded";
		const metrics = imagePen.measureText("H");
		const middle = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
		for (const { letter, x, y } of letters) {
			imagePen.fillText(letter, x, y + middle);
		}
		const { data } = imagePen.getImageData(0, 0, image.width, image.height);
		const cells = new Uint8Array(image.width * image.height);
		for (let index = 0; index < cells.length; index += 1) {
			cells[index] = data[index * 4 + 3] > 110 ? 1 : 0;
		}
		solid = { cells, columns: image.width, left: bounds.left, rows: image.height, top: bounds.top + scrollY };
	};

	const setUp = () => {
		const bounds = steel.getBoundingClientRect();
		edge = bounds.bottom;
		top = Math.round(bounds.top) - ABOVE;
		width = root.clientWidth;
		height = Math.min(innerHeight - top, Math.max(260, target ? target.getBoundingClientRect().bottom + scrollY - top + 10 : 0));
		if (!canvas) {
			canvas = document.createElement("canvas");
			canvas.className = "sparks";
			canvas.setAttribute("aria-hidden", "true");
			document.body.append(canvas);
			pen = canvas.getContext("2d");
			makeGlow();
		}
		canvas.width = width * RATIO;
		canvas.height = height * RATIO;
		canvas.style.cssText = `block-size:${height}px;inline-size:${width}px;inset-block-start:${top}px`;
		pen.setTransform(RATIO, 0, 0, RATIO, 0, -top * RATIO);
		pen.lineCap = "round";
		if (target) {
			makeSolid();
		}
	};

	const isSolid = (x, y) => {
		const column = Math.round((x - solid.left) / MASK);
		const row = Math.round((y + scrollY - solid.top) / MASK);
		return column >= 0 && row >= 0 && column < solid.columns && row < solid.rows && solid.cells[row * solid.columns + column] === 1;
	};

	const move = (spark, elapsed) => {
		spark.age += elapsed;
		spark.speedY += GRAVITY * elapsed;
		spark.speedX *= 1 - 0.35 * elapsed;
		const x = spark.x + spark.speedX * elapsed;
		const y = spark.y + spark.speedY * elapsed;
		if (solid && isSolid(x, y) && !isSolid(spark.x, spark.y)) {
			// The way out is wherever there's more air around the point it touched.
			let outX = 0;
			let outY = 0;
			for (let aroundY = -3; aroundY <= 3; aroundY += 1) {
				for (let aroundX = -3; aroundX <= 3; aroundX += 1) {
					if (!isSolid(x + aroundX * 2, y + aroundY * 2)) {
						outX += aroundX;
						outY += aroundY;
					}
				}
			}
			const length = Math.hypot(outX, outY) || 1;
			outX /= length;
			outY = length === 1 ? -1 : outY / length;
			const into = spark.speedX * outX + spark.speedY * outY;
			if (into < 0) {
				const bounce = 1.28 + spark.spring * 0.24;
				spark.speedX = (spark.speedX - bounce * into * outX) * 0.8;
				spark.speedY = spark.speedY - bounce * into * outY;
				spark.life -= 0.12;
			}
			return;
		}
		spark.x = x;
		spark.y = y;
	};

	const strike = () => {
		// Most are specks that burn out on the way down. A few are big enough to reach the letters and bounce.
		const size = 0.55 + Math.random() ** 2.4 * 1.5;
		const throwAt = contact.direction * (30 + Math.random() ** 1.6 * 280 * (0.4 + heat));
		sparks.push({
			age: 0,
			life: 0.7 + size * 0.95 + Math.random() * 0.4,
			size,
			speedX: throwAt + (Math.random() - 0.5) * 50,
			speedY: -20 - Math.random() * 95,
			spring: Math.random(),
			x: contact.x + (Math.random() - 0.5) * 8,
			y: edge - 1,
		});
	};

	const draw = () => {
		pen.clearRect(0, top, width, height);
		if (heat > 0.01 && contact) {
			const size = 40 + heat * 90;
			pen.globalAlpha = Math.min(1, heat * 1.3);
			pen.drawImage(glow, contact.x - size, edge - steel.clientHeight / 2 - size * 0.16, size * 2, size * 0.32);
		}
		for (const spark of sparks) {
			const share = spark.age / spark.life;
			const fade = share > 0.7 ? Math.max(0, (1 - share) / 0.3) : 1;
			const size = 13 * spark.size * (1 - share * 0.5);
			pen.globalAlpha = fade * 0.7;
			pen.drawImage(glow, spark.x - size, spark.y - size, size * 2, size * 2);
			pen.globalAlpha = fade;
			pen.strokeStyle = COLORS[Math.min(4, Math.floor(share * 5))];
			pen.lineWidth = spark.size * 1.25;
			pen.beginPath();
			pen.moveTo(spark.x - spark.speedX * 0.045, spark.y - spark.speedY * 0.045);
			pen.lineTo(spark.x, spark.y);
			pen.stroke();
		}
		pen.globalAlpha = 1;
	};

	const frame = (now) => {
		const elapsed = Math.max(0, Math.min(0.05, (now - last) / 1000));
		last = now;
		let rubbing = 0;
		if (contact) {
			// A pointer that has stopped sends no events, so its speed has to fade by itself.
			contact.speed *= Math.exp(-elapsed * 7);
			if (contact.touching && now - contact.since > 240 && contact.travel > 50) {
				rubbing = Math.min(1, contact.speed / 1500);
			}
		}
		heat += (rubbing - heat) * (1 - Math.exp(-elapsed * (rubbing > heat ? 2.4 : 1.6)));
		if (rubbing > 0.03) {
			owed += heat * 62 * elapsed;
			while (owed >= 1) {
				owed -= 1;
				if (sparks.length < 140) {
					strike();
				}
			}
		}
		for (const spark of sparks) {
			move(spark, elapsed);
		}
		sparks = sparks.filter((spark) => spark.age < spark.life && spark.y < top + height + 20);
		if (heat > 0.004 || sparks.length > 0 || drawn) {
			draw();
			drawn = sparks.length > 0 || heat > 0.004;
		}
		if (mark) {
			// Enough strikes and the flame catches. It dies down again over half a minute.
			lit = Math.max(0, Math.min(1.25, lit + (heat > 0.12 ? heat * 0.42 : -0.045) * elapsed));
			mark.style.setProperty("--lit", Math.max(0, Math.min(1, (lit - 0.15) / 0.85)).toFixed(3));
		}
		running = !document.hidden && (heat > 0.004 || sparks.length > 0 || (contact?.touching && contact.speed > 2) || lit > 0);
		if (running) {
			requestAnimationFrame(frame);
		} else {
			pen.clearRect(0, top, width, height);
		}
	};

	addEventListener("pointermove", (event) => {
		const near = event.clientY > edgeTop() - 12 && event.clientY < edgeBottom() + 12;
		if (!near) {
			if (contact) {
				contact.touching = false;
			}
			return;
		}
		if (!canvas) {
			setUp();
		}
		const now = performance.now();
		if (!contact?.touching) {
			contact = { direction: 1, since: now, speed: 0, time: now, touching: true, travel: 0, x: event.clientX };
		}
		const step = event.clientX - contact.x;
		const elapsed = Math.max(4, now - contact.time) / 1000;
		contact.travel += Math.abs(step);
		contact.speed += (Math.abs(step) / elapsed - contact.speed) * Math.min(1, elapsed * 14);
		contact.direction = step === 0 ? contact.direction : Math.sign(step);
		contact.time = now;
		contact.x = event.clientX;
		if (!running) {
			running = true;
			last = now;
			requestAnimationFrame(frame);
		}
	}, { passive: true });

	let box = steel.getBoundingClientRect();
	const edgeTop = () => box.top;
	const edgeBottom = () => box.bottom;
	addEventListener("resize", () => {
		box = steel.getBoundingClientRect();
		if (canvas) {
			setUp();
		}
	});
	document.addEventListener("visibilitychange", () => {
		sparks = [];
		running = false;
	});
}
