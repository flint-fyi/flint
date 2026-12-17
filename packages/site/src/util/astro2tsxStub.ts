export const AstroFrontmatterStatus = {
	Closed: "closed",
	DoesntExist: "doesnt-exist",
	Open: "open",
};

export function convertToTsx(): never {
	throw new Error("@astrojs/astro2tsx is not available in the site build.");
}
