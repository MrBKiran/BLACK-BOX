/** Small pictures of everyone and everything, rendered from the scene itself. */
const files = import.meta.glob('../thumbs/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const thumb = (id: string) => files[`../thumbs/${id}.webp`] ?? '';
