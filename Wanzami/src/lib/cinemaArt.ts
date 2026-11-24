/** Scene frames supplied for the approved Cinema direction. Catalogue records,
 * prices and access always come from the existing live services. */
const scenes: Record<string, string> = {
  '167': 'ruin', '166': 'those-focking-nigerians', '165': 'against-creation',
  '164': 'traffick', '163': 'quicksand', '170': 'the-mountain-holiday', '168': 'sons-of-adam',
};
export function cinemaArt(id?: string | number | null, fallback?: string | null, hero = false): string {
  const key = String(id ?? '');
  const slug = scenes[key];
  if (!slug) return fallback || '/media/mark.png';
  return `/stills/${slug}${hero && ['167', '166', '163'].includes(key) ? '-hero' : ''}.webp`;
}
