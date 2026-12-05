// Browser stand-in for node:fs, used only by the CMS preview bundle (scripts/copy-vendor-assets.mjs).
// The site's Markdown plugins read uploaded .pgn files from disk; in the preview such a link simply stays a link.
export const existsSync = () => false;
export const readFileSync = () => '';
export default { existsSync, readFileSync };
