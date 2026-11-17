type KeyHandler = (event: KeyboardEvent) => void

let handler: KeyHandler | null = null
let installed = false

// Zavolat co nejdřív. Listener je na window v capture fázi,
// takže dostane událost dřív než Twitch (a pokud se zaregistruje první, i dřív než jiné skripty).
export function installKeyboardCapture(): void {
  if (installed) return
  installed = true
  window.addEventListener('keydown', (event) => handler?.(event), true)
}

// Komponenta si tu za běhu nastavuje (a při unmountu ruší) svoji logiku.
export function setKeyHandler(next: KeyHandler | null): void {
  handler = next
}