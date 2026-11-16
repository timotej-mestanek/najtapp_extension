import type { MessageContext } from '../lib/twitch/message'

interface MessageOverlayProps {
  ctx: MessageContext
}

function MessageOverlay({ ctx }: MessageOverlayProps) {
  return (
    <div
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        borderRadius: '4px',
        color: '#fff',
        fontSize: '0.75rem',
        padding: '2px 6px',
      }}
    >
      <strong>{ctx.username ?? 'Unknown user'}</strong>
      <span>: {ctx.body?.textContent ?? ''}</span>
    </div>
  )
}

export default MessageOverlay
