import { expect, test } from 'claude-code/testing'
import { split } from './fences.js'
import { COMPACT, CORE, EXTRA, GUIDANCE, MINIMAL, MORE, TUNED } from './guidance.js'
import { render } from './vendor/pele.js'

const GOOD = 'flowchart LR\n  A[Draft] --> B[Published]'
const BAD = 'flowchart LR\n  A[Draft --> B'
const fenced = (source: string) => '```mermaid\n' + source + '\n```'

const MESSAGE = {
  plugin: 'pele-diagrams',
  component: 'AssistantMessage',
  requestId: 'msg-1',
  props: { text: '', isFirstOfReply: true },
} as const

test('every skeleton the guidance teaches renders', async () => {
  for (const row of [...CORE, ...MORE, ...EXTRA]) {
    let svg = ''
    try {
      svg = render(row.source).svg
    } catch (error) {
      throw new Error(`${row.type}: ${(error as Error).message}`)
    }
    expect(svg.startsWith('<svg')).toBe(true)
  }
})

test('the guidance fits under the 10,000 characters a hook may add as context', async () => {
  expect(GUIDANCE.length < 10000).toBe(true)
  for (const row of [...CORE, ...MORE, ...EXTRA]) expect(GUIDANCE.includes(row.source.split('\n')[0])).toBe(true)
  expect(MINIMAL.includes('flowchart')).toBe(false)
  expect(COMPACT.length < GUIDANCE.length / 2).toBe(true)
  for (const row of [...CORE, ...MORE, ...EXTRA]) expect(COMPACT.includes('`' + row.type + '`')).toBe(true)
  for (const row of [...CORE, ...MORE, ...EXTRA]) expect(TUNED.includes('`' + row.type + '`')).toBe(true)
  expect(TUNED.length < GUIDANCE.length / 2).toBe(true)
})

test('only closed, top-level mermaid fences are diagrams', async () => {
  const kinds = (text: string) => split(text).map(segment => segment.kind)
  expect(kinds('Intro\n\n' + fenced(GOOD) + '\n\nOutro')).toEqual(['prose', 'mermaid', 'prose'])
  // Still streaming: the fence has not closed.
  expect(kinds('Intro\n\n```mermaid\nflowchart LR')).toEqual(['prose'])
  // An example of how to write one, inside another fence.
  expect(kinds('````markdown\n' + fenced(GOOD) + '\n````')).toEqual(['prose'])
  expect(kinds('```ts\nconst mermaid = 1\n```')).toEqual(['prose'])
})

test('a reply with a diagram is drawn as prose and SVG, in order', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: ['engine'] })
  })
  for (const surface of ['desktop', 'vscode'] as const) {
    const ui = await $.ui.mount({
      ...MESSAGE,
      surface,
      props: { ...MESSAGE.props, text: 'Here is the flow.\n\n' + fenced(GOOD) + '\n\nThat is all.' },
    })
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    expect((await ui.findAll({ type: 'Markdown' })).length).toBe(2)
    expect(await ui.find({ type: 'Text', text: /engine/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('a reply with no diagram, or a broken one, is left to the app', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: ['engine'] })
  })
  for (const text of ['Just prose about mermaid.', fenced(BAD)]) {
    const ui = await $.ui.mount({ ...MESSAGE, surface: 'desktop', props: { ...MESSAGE.props, text } })
    expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
    await ui.unmount()
  }
})

test('the terminal keeps the source', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: ['engine'] })
  })
  const ui = await $.ui.mount({
    ...MESSAGE,
    surface: 'terminal',
    props: { ...MESSAGE.props, text: fenced(GOOD) },
  })
  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()
})
