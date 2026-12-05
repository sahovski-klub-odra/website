// Browser stand-in for node:crypto (CMS preview bundle only; not used at runtime there).
export const createHash = () => ({ update() { return this; }, digest: () => '' });
export default { createHash };
