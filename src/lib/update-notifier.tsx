import { createRoot, type Root } from 'react-dom/client'
import { UpdateNotice } from '../components/updates/UpdateNotice'
import { waitForElement } from './dom'

interface MountedNotice {
  body: HTMLElement
  mount: HTMLDivElement
  root: Root
  bodyObserver: MutationObserver
  parentObserver: MutationObserver | null
}

export function startUpdateNotifier(): () => void {
  let active = true
  let cancelWait: (() => void) | null = null
  let mounted: MountedNotice | null = null

  const unmount = () => {
    if (!mounted) {
      return
    }

    const current = mounted
    mounted = null
    current.bodyObserver.disconnect()
    current.parentObserver?.disconnect()
    current.root.unmount()
    current.mount.remove()
  }

  const waitForBody = () => {
    if (!active || cancelWait || mounted) {
      return
    }

    let foundBody = false
    const cancel = waitForElement('body', (body) => {
      foundBody = true
      cancelWait = null

      const mount = document.createElement('div')
      mount.dataset.mrUpdateNotice = ''
      const bodyObserver = new MutationObserver(() => {
        if (!body.isConnected || !mount.isConnected) {
          unmount()
          waitForBody()
        }
      })
      const parentObserver = body.parentElement
        ? new MutationObserver(() => {
            if (!body.isConnected || !mount.isConnected) {
              unmount()
              waitForBody()
            }
          })
        : null
      const state: MountedNotice = {
        body,
        mount,
        root: createRoot(mount),
        bodyObserver,
        parentObserver,
      }
      mounted = state
      body.append(mount)
      bodyObserver.observe(body, { childList: true })
      if (body.parentElement && parentObserver) {
        parentObserver.observe(body.parentElement, { childList: true })
      }
      state.root.render(<UpdateNotice />)
    })

    if (!foundBody) {
      cancelWait = cancel
    }
  }

  waitForBody()

  return () => {
    active = false
    cancelWait?.()
    cancelWait = null
    unmount()
  }
}
