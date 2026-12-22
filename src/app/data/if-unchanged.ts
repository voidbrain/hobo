/** `readAt` is the `updatedAt` of what the caller read: the server leaves it alone, 412, when it changed since (B-020). */
export const ifUnchanged = (readAt: string) => ({ headers: { 'if-match': `"${readAt}"` } });
