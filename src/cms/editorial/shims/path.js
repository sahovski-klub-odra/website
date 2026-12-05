// Browser stand-in for node:path (CMS preview bundle only).
const norm = (...p) => p.filter(Boolean).join('/').replace(/\/+/g, '/');
export const join = norm;
export const resolve = norm;
export const dirname = (p) => String(p).replace(/\/[^/]*$/, '') || '/';
export default { join, resolve, dirname };
