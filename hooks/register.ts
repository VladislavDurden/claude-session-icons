import type { EngineInterface, Register } from 'claude-code'

const SERVER = 'ccd_session_mgmt'
const FALLBACK = '💬'
const ICON_RE = /^\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/u
const PLACEHOLDER_TITLES = new Set(['', 'new session', 'untitled', 'новая сессия'])

type SessionMeta = { title?: string; label?: string }

const leadingIcon = (text: string) => text.trim().match(ICON_RE)?.[0]

async function readSession($: EngineInterface): Promise<SessionMeta | undefined> {
  const r = await $.mcp.call(SERVER, 'get_session', { session_id: 'self' })
  if (r.isError) return undefined
  const text = r.content.find(b => b.type === 'text')?.text
  if (!text) return undefined
  try {
    return JSON.parse(text) as SessionMeta
  } catch {
    return undefined
  }
}

async function firstPrompt($: EngineInterface): Promise<string> {
  const messages = await $.session.messages()
  return messages.find(m => m.role === 'user' && m.text.trim())?.text.slice(0, 600) ?? ''
}

async function pickIcon($: EngineInterface, title: string): Promise<string> {
  const prompt = [
    'Pick ONE emoji that will be the icon of this coding session in a sidebar list.',
    'It must help tell this session apart from others at a glance: be concrete about the topic',
    '(🐛 bug, 🎨 styles/UI, 🔀 git/MR, 🧪 tests, 📊 data, 🔐 auth, 🎮 games, 🎬 video, 🧩 plugin/mod, 📝 docs…).',
    'Reply with the single emoji only, nothing else.',
    '',
    `Session title: ${title}`,
    `First message: ${await firstPrompt($)}`,
  ].join('\n')
  const r = await $.model.complete({ model: 'haiku', prompt, maxTokens: 16 })
  return (r.isAnswered && leadingIcon(r.text)) || FALLBACK
}

async function setTitle($: EngineInterface, title: string) {
  await $.mcp.call(SERVER, 'set_session_title', { session_id: 'self', title })
}

async function ensureIcon($: EngineInterface) {
  const meta = await readSession($)
  const title = meta?.title?.trim() ?? ''
  if (PLACEHOLDER_TITLES.has(title.toLowerCase())) return

  const key = `icon:${await $.session.id()}`
  const stored = (await $.store.get(key)) as string | undefined

  if (stored) {
    const isAppTitle = meta?.label?.includes('auto-generated') ?? false
    if (!title.startsWith(stored) && isAppTitle) await setTitle($, `${stored} ${title}`)
    return
  }

  const existing = leadingIcon(title)
  if (existing) {
    await $.store.set(key, existing, { ifVersion: 0 })
    return
  }

  const icon = await pickIcon($, title)
  const { isSet } = await $.store.set(key, icon, { ifVersion: 0 })
  if (isSet) await setTitle($, `${icon} ${title}`)
}

let running: Promise<void> | undefined

export const register: Register = on => {
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined && !running) {
      running = ensureIcon($)
        .catch(err => $.ui.log(`session-icons: ${String(err)}`))
        .finally(() => {
          running = undefined
        })
      $.session.waitUntil(running, { label: 'session-icons' })
    }
    return done
  })
}
