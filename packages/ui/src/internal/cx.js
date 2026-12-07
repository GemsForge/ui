/** Joins class names, skipping empty values. */
export const cx = (...names) => names.filter(Boolean).join(' ');
