// These are minimum on-screen times, independent of the animation speed.
export function battleReadingMs(text, pace = 'normal') {
 const line = text?.trim();
 if (!line || pace === 'fast') return 0;
 const length = Array.from(line.replace(/\s+/gu, ' ')).length;
 const normal = Math.min(5000, 1800 + Math.max(0, length - 12) * 85);
 return pace === 'slow' ? Math.round(normal * 1.5) : normal;
}
