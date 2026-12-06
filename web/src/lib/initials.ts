/** Up to two letters, which is all that fits in an avatar.
 *
 * Personas used to be colour-coded from their id. That made the switcher louder
 * than anything it sat next to, and the colour meant nothing — it was an id in
 * disguise. One accent, used for the thing that is currently active, carries
 * more information than eight that are merely different.
 */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}
