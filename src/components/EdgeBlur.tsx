/**
 * A band at the top and the bottom of the screen where content goes progressively out of
 * focus as it scrolls away. Scenery only: hidden from assistive tech, and it takes no pointer.
 * Drawn in globals.css under `.edge-blur`.
 */
export function EdgeBlur() {
  return (
    <>
      {(['top', 'bottom'] as const).map((edge) => (
        <div key={edge} aria-hidden className="edge-blur" data-edge={edge}>
          <i />
          <i />
          <i />
          <i />
        </div>
      ))}
    </>
  )
}
