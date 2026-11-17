export function waitForElement(
  selector: string,
  callback: (element: HTMLElement) => void,
): () => void {
  let active = true
  let observer: MutationObserver | null = null

  const findElement = (): boolean => {
    if (!active) {
      return false
    }

    const element = document.querySelector<HTMLElement>(selector)
    if (!element) {
      return false
    }

    observer?.disconnect()
    callback(element)
    return true
  }

  if (!findElement()) {
    observer = new MutationObserver(() => {
      findElement()
    })
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    })
  }

  return () => {
    active = false
    observer?.disconnect()
  }
}
