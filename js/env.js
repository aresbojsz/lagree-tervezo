// Futási környezet: önálló webapp (PWA) vagy Claude-ban megnyitott oldal (beágyazott keretben).
export const IN_FRAME = (() => {
  try { return window.self !== window.top; } catch { return true; }
})();

export const HAS_CLAUDE = typeof window.claude?.use === 'function';

/** Claude képesség lekérése időkorláttal; null, ha nem érhető el. */
export async function claudeUse(name, ms = 10000) {
  if (typeof window.claude?.use !== 'function') return null;
  try {
    return await Promise.race([
      window.claude.use(name),
      new Promise((resolve) => setTimeout(() => resolve(null), ms)),
    ]);
  } catch {
    return null;
  }
}
