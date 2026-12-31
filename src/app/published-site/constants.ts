export const siteFile = 'tree.json';
export const previewFile = 'preview.json';
export const publishedTreeId = 'family';

// The image refuses a newer format than the one it knows, so raise this when old ones cannot read it.
export const siteFormat = 1;

// Not named after Aner, because the worker in offline.js removes its older caches by that name.
export const previewCache = 'publishing-preview';
export const lastLookKey = 'aner-last-look:';
