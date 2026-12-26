import { rule } from "../../kits/product/kit.mjs";

const stage = document.querySelector(".k-stage");
const press = stage?.querySelector(".k-press");

// Scripts that came from another page's HTML only run when they're made again.
function revive(script) {
	const copy = document.createElement("script");
	for (const { name, value } of script.attributes) {
		copy.setAttribute(name, value);
	}
	copy.textContent = script.textContent;
	return copy;
}

function whenLinted(live) {
	return new Promise((resolve) => {
		const done = () => live.querySelector(".cm-editor") && live.querySelector('[class*="_report_"]');
		const observer = new MutationObserver(() => {
			if (done()) {
				observer.disconnect();
				resolve();
			}
		});
		observer.observe(live, { childList: true, subtree: true });
	});
}

// Puts the real playground, from the playground's own page, where its picture was.
async function start() {
	press.disabled = true;
	press.firstElementChild.textContent = "Starting the playground…";
	try {
		const response = await fetch("/playground/");
		const page = new DOMParser().parseFromString(await response.text(), "text/html");
		const holder = page.querySelector("astro-island").parentElement;
		const live = document.createElement("div");
		live.className = "k-live";
		for (const child of [...holder.children]) {
			live.append(child.matches("script") ? revive(child) : child);
		}
		const linted = whenLinted(live);
		stage.append(live);
		await linted;
		stage.dataset.live = "";
		stage.querySelector(".k-still").remove();
		press.remove();
		live.querySelector(".cm-content").focus({ preventScroll: true });
	} catch {
		location.href = "/playground/";
	}
}
press?.addEventListener("click", start);

const encoder = new TextEncoder();

// The format that the playground's own Copy link button makes.
async function playgroundLink(code, name) {
	const state = JSON.stringify({ activeFileName: name, files: [{ code: `${code}\n`, name }] });
	const stream = new Blob([encoder.encode(state)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
	const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
	const text = btoa(String.fromCodePoint(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
	return `/playground/#files=${text}`;
}

// playable.json lists the rules that the playground really reports in their page's own examples, and which example that is.
if (rule && ["json", "jsx", "ts"].includes(rule.plugin)) {
	const response = await fetch(new URL("playable.json", import.meta.url));
	const index = (await response.json())[rule.plugin]?.[rule.slug];
	const block = index === undefined ? undefined : [...document.querySelectorAll('.k-bad[role="tabpanel"] .expressive-code')][index];
	if (block) {
		const code = block.querySelector("[data-code]").dataset.code.replaceAll("\u007f", "\n");
		const extension = block.querySelector("pre").dataset.language.replace("typescript", "ts");
		const link = document.createElement("a");
		link.className = "sl-link-button not-content primary k-open";
		link.textContent = "Open in the playground";
		link.href = await playgroundLink(code, `index.${extension}`);
		document.querySelector(".details").before(link);
	}
}
