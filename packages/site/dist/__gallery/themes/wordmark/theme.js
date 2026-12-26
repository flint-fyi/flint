import { underlineReports } from "../../kits/poster/kit.mjs";

// How wide each letter of Bricolage Grotesque 800 is, for a first fit before the font has loaded.
const widths = {" ":0.203,"!":0.268,"\"":0.34,"#":0.613,"$":0.575,"%":0.948,"&":0.697,"'":0.174,"(":0.303,")":0.303,"*":0.457,"+":0.486,",":0.193,"-":0.313,".":0.246,"/":0.349,"0":0.594,"1":0.31,"2":0.551,"3":0.565,"4":0.607,"5":0.565,"6":0.592,"7":0.498,"8":0.608,"9":0.603,":":0.25,";":0.235,"<":0.486,"=":0.486,">":0.486,"?":0.396,"@":0.936,"A":0.659,"B":0.608,"C":0.631,"D":0.621,"E":0.54,"F":0.51,"G":0.649,"H":0.637,"I":0.243,"J":0.323,"K":0.623,"L":0.46,"M":0.822,"N":0.694,"O":0.661,"P":0.586,"Q":0.659,"R":0.615,"S":0.585,"T":0.516,"U":0.627,"V":0.632,"W":0.915,"X":0.623,"Y":0.595,"Z":0.55,"[":0.295,"\\":0.349,"]":0.295,"^":0.53,"_":0.527,"`":0.283,"a":0.543,"b":0.576,"c":0.539,"d":0.576,"e":0.537,"f":0.376,"g":0.549,"h":0.562,"i":0.234,"j":0.244,"k":0.541,"l":0.234,"m":0.86,"n":0.562,"o":0.567,"p":0.574,"q":0.574,"r":0.4,"s":0.517,"t":0.368,"u":0.557,"v":0.53,"w":0.799,"x":0.543,"y":0.539,"z":0.483,"{":0.321,"|":0.218,"}":0.321,"~":0.486};
const tracking = -0.02;
const word = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="40 -719 1788 731"><path d="M40 0V-660H491V-525H202V-367H457V-235H202V0ZM532 0V-700H694V0ZM752 0V-528H914V0ZM832 -566Q786 -566 762 -586Q737 -605 737 -642Q737 -680 762 -700Q786 -719 832 -719Q879 -719 904 -699Q928 -679 928 -642Q928 -606 904 -586Q879 -566 832 -566ZM972 0V-528H1109V-313H1117Q1123 -391 1143 -442Q1163 -492 1200 -517Q1237 -542 1294 -542Q1380 -542 1424 -485Q1467 -428 1467 -315V0H1305V-294Q1305 -348 1288 -375Q1272 -402 1236 -402Q1206 -402 1183 -381Q1160 -360 1147 -313Q1134 -266 1134 -187V0ZM1731 12Q1638 12 1592 -36Q1547 -83 1547 -183V-402H1489V-504H1492Q1554 -512 1580 -546Q1606 -579 1612 -647V-649H1707V-528H1828V-398H1707V-198Q1707 -160 1726 -144Q1744 -128 1771 -128Q1785 -128 1800 -132Q1815 -136 1828 -143V-2Q1797 7 1773 10Q1749 12 1731 12Z"/></svg>`;
const root = document.documentElement;
const title = document.querySelector("h1#_top:not(.k-home *)");
const names = [...document.querySelectorAll(".k-names .k-fit"), ...(title ? [title] : [])];

function layer(name) {
	const fill = document.createElement("span");
	const solid = document.createElement("span");
	fill.className = "k-fill";
	fill.setAttribute("aria-hidden", "true");
	solid.append(...[...name.childNodes].map((node) => node.cloneNode(true)));
	fill.append(solid);
	return fill;
}

try {
	title?.classList.add("k-fit");
	for (const name of names) {
		const text = name.textContent.trim();
		// A little spare, since letters also shift closer in pairs.
		name.style.setProperty("--k", [...text].reduce((sum, letter) => sum + (widths[letter] ?? 0.6) + tracking, 0.04));
		name.append(layer(name));
	}
} finally {
	root.dataset.readyWordmark = "";
}

if (!document.querySelector('[class*="_playground_"]')) {
	document.querySelector(".page").insertAdjacentHTML("beforeend", `<div class="k-word" id="k-word-end"><div class="k-outline">${word}</div><div class="k-fill"><div>${word}</div></div></div>`);
}

// Then to the pixel, once the font is in.
await document.fonts.load('800 20px "Bricolage Grotesque"');
const measured = names.map((name) => {
	const size = Number.parseFloat(getComputedStyle(name).fontSize);
	const range = document.createRange();
	range.setStart(name, 0);
	range.setEndBefore(name.lastChild);
	const boxes = [...range.getClientRects()];
	const top = boxes[0]?.top;
	return boxes.length && boxes.every((box) => Math.abs(box.top - top) < 2) ? (Math.max(...boxes.map((box) => box.right)) - boxes[0].left) / size + 0.02 : undefined;
});
for (const [index, name] of names.entries()) {
	if (measured[index]) {
		name.style.setProperty("--k", measured[index]);
	} else {
		name.classList.add("k-wraps");
	}
}

await underlineReports();
