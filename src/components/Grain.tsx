/**
 * Film grain over the whole page, in CSS alone (the grain from the Vernier landing page).
 *
 * One 256px fractal-noise tile, contrast-stretched so each pixel lands near black or white, is
 * decoded once. The layer is the viewport plus one tile, and it jumps by whole pixels to ten
 * unrelated offsets every half second: 20 frames a second of fresh-looking grain, run by the
 * compositor without waking the main thread. Whole-pixel jumps keep it sharp. Under reduced
 * motion, or without a GPU (GpuEffects), it holds still: texture is fine, animation is not.
 *
 * Alpha stays low enough to read through: this sits over body text.
 */
export function Grain() {
  return <div aria-hidden className="grain" />
}
