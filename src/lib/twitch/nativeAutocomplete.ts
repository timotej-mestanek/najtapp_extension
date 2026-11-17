const HIDE_ATTR = 'data-emote-ext-hidden'
const ACTIVE_ATTR = 'data-emote-autocomplete'
const NATIVE_LIST = '.autocomplete-match-list'

export function installNativeAutocompleteHider(): () => void {
  const style = document.createElement('style')
  style.textContent = `
    html[${ACTIVE_ATTR}] [${HIDE_ATTR}] { display: none !important; }
  `
  ;(document.head ?? document.documentElement).append(style)
  return () => style.remove()
}

export function markNativeAutocomplete(input: HTMLElement): void {
  for (const list of document.querySelectorAll<HTMLElement>(NATIVE_LIST)) {
    if (list.contains(input)) continue

    let el = list
    while (el.parentElement && !el.parentElement.contains(input)) {
      el = el.parentElement
    }
    el.setAttribute(HIDE_ATTR, '')
  }
}


export function activateNativeHiding(input: HTMLElement): () => void {
  const root = document.documentElement
  root.setAttribute(ACTIVE_ATTR, '')
  markNativeAutocomplete(input)

  const observer = new MutationObserver(() => markNativeAutocomplete(input))
  observer.observe(document.body, { childList: true, subtree: true })

  return () => {
    observer.disconnect()
    root.removeAttribute(ACTIVE_ATTR)
  }
}