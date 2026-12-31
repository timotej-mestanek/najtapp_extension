import { createRoot, type Root } from 'react-dom/client'
import { BottomPanels } from '../../components/panels/BottomPanels'
import { waitForElement } from '../dom'

const MASONRY_CONTAINER =
  '[data-test-selector="masonry_container_selector"]'
const TARGET_CHANNEL = 'n4jtik'

interface HiddenElement {
  element: HTMLElement
  display: string
  priority: string
}

interface MountedPanels {
  container: HTMLElement
  mount: HTMLElement
  root: Root
  observer: MutationObserver
  containerObserver: MutationObserver
  hiddenElements: Map<HTMLElement, HiddenElement>
  previousHostMarker: string | null
}

function isTargetChannel(): boolean {
  return window.location.pathname.split('/')[1]?.toLowerCase() === TARGET_CHANNEL
}

export function startBottomPanels(): () => void {
  let active = true
  let waiting = false
  let cancelWait: (() => void) | null = null
  let mounted: MountedPanels | null = null

  const restoreAndUnmount = () => {
    if (!mounted) {
      return
    }

    const current = mounted
    mounted = null
    current.observer.disconnect()
    current.containerObserver.disconnect()
    current.root.unmount()
    current.mount.remove()
    if (current.previousHostMarker === null) {
      current.container.removeAttribute('data-mr-bottom-panels-host')
    } else {
      current.container.setAttribute(
        'data-mr-bottom-panels-host',
        current.previousHostMarker,
      )
    }

    for (const { element, display, priority } of current.hiddenElements.values()) {
      if (display) {
        element.style.setProperty('display', display, priority)
      } else {
        element.style.removeProperty('display')
      }
    }
  }

  const hideElement = (state: MountedPanels, node: Node) => {
    if (
      !(node instanceof HTMLElement) ||
      node === state.mount ||
      node.contains(state.mount) ||
      state.hiddenElements.has(node)
    ) {
      return
    }

    state.hiddenElements.set(node, {
      element: node,
      display: node.style.getPropertyValue('display'),
      priority: node.style.getPropertyPriority('display'),
    })
    node.style.setProperty('display', 'none', 'important')
  }

  const mountPanels = (container: HTMLElement) => {
    if (!active || !isTargetChannel() || mounted) {
      return
    }

    const previousHostMarker = container.getAttribute(
      'data-mr-bottom-panels-host',
    )
    const mount = document.createElement('div')
    mount.className = 'mr-bottom-panels-mount'
    const state: MountedPanels = {
      container,
      mount,
      root: createRoot(mount),
      observer: new MutationObserver((records) => {
        for (const record of records) {
          record.addedNodes.forEach((node) => hideElement(state, node))
        }
      }),
      containerObserver: new MutationObserver(() => {
        if (!container.isConnected || !mount.isConnected) {
          restoreAndUnmount()
          waitForContainer()
        }
      }),
      hiddenElements: new Map(),
      previousHostMarker,
    }

    Array.from(container.children).forEach((child) =>
      hideElement(state, child),
    )
    container.setAttribute('data-mr-bottom-panels-host', '')
    container.append(mount)
    state.observer.observe(container, { childList: true })
    if (container.parentElement) {
      state.containerObserver.observe(container.parentElement, {
        childList: true,
      })
    }
    mounted = state
    state.root.render(<BottomPanels />)
  }

  const waitForContainer = () => {
    if (!active || waiting || mounted || !isTargetChannel()) {
      return
    }

    waiting = true
    cancelWait = waitForElement(MASONRY_CONTAINER, (element) => {
      waiting = false
      cancelWait = null
      mountPanels(element)
    })
  }

  const sync = () => {
    if (!isTargetChannel()) {
      restoreAndUnmount()
      return
    }

    if (
      mounted &&
      (!mounted.container.isConnected || !mounted.mount.isConnected)
    ) {
      restoreAndUnmount()
    }

    waitForContainer()
  }

  const handleClick = () => {
    queueMicrotask(sync)
  }
  window.addEventListener('popstate', sync)
  window.addEventListener('hashchange', sync)
  window.addEventListener('click', handleClick, true)
  waitForContainer()

  return () => {
    active = false
    window.removeEventListener('popstate', sync)
    window.removeEventListener('hashchange', sync)
    window.removeEventListener('click', handleClick, true)
    cancelWait?.()
    restoreAndUnmount()
  }
}
