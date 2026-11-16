import type { Processor } from '../chat-observer'

export function imageRenderer(
  resolveUrl: (name: string) => string | null,
): Processor {
  return (ctx) => {
    if (!ctx.body) {
      return
    }

    const container = document.createElement('span')
    container.className = 'mr-custom-images'

    for (const match of ctx.body.textContent?.matchAll(/:([a-zA-Z0-9_]+):/g) ?? []) {
      const name = match[1]
      if (!name) {
        continue
      }

      const url = resolveUrl(name)
      if (!url) {
        continue
      }

      const image = document.createElement('img')
      image.src = url
      image.alt = `:${name}:`
      image.height = 28
      image.style.verticalAlign = 'middle'
      container.append(image)
    }

    ctx.body.append(container)
    return () => container.remove()
  }
}
