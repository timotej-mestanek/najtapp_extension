export interface TwitchEmote {
  id: string
  trigger: string
  fullImageUrl: string
}

// stateNode je stabilní (na rozdíl od fiberu, který React střídá), props čteme čerstvé
let cachedNode: any = null
let lastSearch = 0

function findNode(input: HTMLElement): any {
  const key = Object.keys(input).find((k) => k.startsWith('__reactFiber$'))
  if (!key) return null

  // vyjít na kořen stromu
  let root = (input as any)[key]
  while (root.return) root = root.return

  // DFS přes celý strom
  const stack = [root]
  while (stack.length) {
    const fiber = stack.pop()
    const node = fiber.stateNode
    if (node && node.props && 'emoteSetsData' in node.props) return node
    if (fiber.sibling) stack.push(fiber.sibling)
    if (fiber.child) stack.push(fiber.child)
  }
  return null
}

export function getTwitchEmotes(input: HTMLElement): TwitchEmote[] {
  if (!cachedNode?.props) {
    // hledání je drahé, neopakovat častěji než jednou za 2 s
    if (Date.now() - lastSearch < 2000) return []
    lastSearch = Date.now()
    cachedNode = findNode(input)
    if (!cachedNode) return []
  }

  const data = cachedNode.props.emoteSetsData
  if (!data || data.loading || !Array.isArray(data.emoteSets)) return []

  const result: TwitchEmote[] = []
const seenSets = new Set<string>()
const seenTokens = new Set<string>()

for (const set of data.emoteSets) {
  if (set.id === 'FrankerFaceZWasHere' || set.id === 'BETTERTTV_EMOTES') continue
  if (seenSets.has(set.id)) continue
  seenSets.add(set.id)

  for (const e of set.emotes ?? []) {
    if (!e.id || !e.token || seenTokens.has(e.token)) continue
    seenTokens.add(e.token)
    result.push({
      id: e.id,
      trigger: e.token,
      fullImageUrl: `https://static-cdn.jtvnw.net/emoticons/v2/${e.id}/default/dark/2.0`,
    })
  }
}
return result
}