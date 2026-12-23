import { expect, mock, test } from 'claude-code/testing'
import type { McpToolResult } from 'claude-code'

type Body = Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>
type TestOn = Parameters<Body>[1]
type Meta = { title: string; label: string }

const reply = (text: string): { value: McpToolResult } => ({
  value: { content: [{ type: 'text', text }], isError: false },
})

const { setTimeout: later } = globalThis as unknown as { setTimeout: (f: () => void, ms: number) => void }
const flush = () => new Promise<void>(resolve => later(resolve, 30))

function app(on: TestOn, meta: Meta, emoji: string) {
  const renames: string[] = []
  const logs: string[] = []
  let asked = 0
  mock.store(on)
  on('turn.complete', () => ({ text: 'done' }))
  on('mcp.call', (_, e) => {
    if (e.tool !== 'set_session_title') return reply(JSON.stringify(meta))
    const title = String(e.args.title)
    renames.push(title)
    meta.title = title
    meta.label = 'custom title'
    return reply('ok')
  })
  on('model.complete', () => {
    asked++
    return { value: { isAnswered: true, text: emoji, usage: { input_tokens: 1, output_tokens: 1 }, model: 'haiku' } } as never
  })
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.messages', () => ({ value: [{ role: 'user', text: 'почини баг в шапке', toolUses: [] }] }) as never)
  on('session.waitUntil', () => ({ value: undefined }))
  on('ui.log', (_, e) => { logs.push(JSON.stringify(e)); return { value: undefined } })
  return { renames, logs, asked: () => asked }
}

const turn = { answer: 'done', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

test('the icon is picked once and kept', async ($, on) => {
  const a = app(on, { title: 'Баг в шапке', label: '(auto-generated title)' }, '🐛')

  await $.turn.complete(turn)
  await flush()
  expect(a.renames).toEqual(['🐛 Баг в шапке'])

  await $.turn.complete(turn)
  await flush()
  expect(a.renames).toEqual(['🐛 Баг в шапке'])
  expect(a.asked()).toBe(1)
})

test('an app-regenerated title gets the same icon back', async ($, on) => {
  const meta = { title: 'Баг в шапке', label: '(auto-generated title)' }
  const a = app(on, meta, '🐛')
  await $.turn.complete(turn)
  await flush()

  meta.title = 'Баг в шапке и футере'
  meta.label = '(auto-generated title)'
  await $.turn.complete(turn)
  await flush()
  expect(a.renames.at(-1)).toBe('🐛 Баг в шапке и футере')
  expect(a.asked()).toBe(1)
})

test('a title the user renamed without the icon is left alone', async ($, on) => {
  const meta = { title: 'Баг в шапке', label: '(auto-generated title)' }
  const a = app(on, meta, '🐛')
  await $.turn.complete(turn)
  await flush()

  meta.title = 'Мой заголовок'
  meta.label = 'custom title'
  await $.turn.complete(turn)
  await flush()
  expect(a.renames).toEqual(['🐛 Баг в шапке'])
})

test('a title that already starts with an emoji is kept as is', async ($, on) => {
  const a = app(on, { title: '🚀 Релиз', label: '(auto-generated title)' }, '🐛')
  await $.turn.complete(turn)
  await flush()
  expect(a.renames).toEqual([])
  expect(a.asked()).toBe(0)
})

test('a placeholder title waits for a real one', async ($, on) => {
  const a = app(on, { title: 'New session', label: '' }, '🐛')
  await $.turn.complete(turn)
  await flush()
  expect(a.renames).toEqual([])
  expect(a.asked()).toBe(0)
})
