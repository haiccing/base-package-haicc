// The package's protocol as it is mounted: its protocol.js, what a runtime
// loads, its config value by value, and its action run on a minimal
// execution, in memory: the links it reads by URI (through exec.xpath, the
// real query), what it executes
// here and what it sends on, kept. No mrepo is built. Every action the
// config names must be run here: the last test fails when one was left out.
import test from '../../modules/node_modules/brittle/index.js'
import { mkdtempSync, rmSync } from '../../modules/node_modules/bare-fs/index.js'
import { join } from '../../modules/node_modules/bare-path/index.js'
import { tmpdir } from '../../modules/node_modules/bare-os/index.js'
import { query } from '../../modules/pear-full-square/mrepo-base-xpath/index.js'
import * as mounted from '../../protocol.js'

const ran = new Set()
// an action that wrote into the execution's log as it ran: every one must
const logged = new Set()
const act = async (name, exec, form) => {
  ran.add(name)
  const before = exec.entries?.length ?? 0
  // (one refused has logged too, before it threw)
  try { return await mounted.actions.haicc[name](exec, form) } finally { if ((exec.entries?.length ?? 0) > before) logged.add(name) }
}

// An execution as the action sees it: this mrepo's folder, its files by
// path, read as a tree; a command executed here answers with what it was
// given, and where it stood.
function execution (files = {}) {
  const executed = []
  const sent = []
  const kind = p => (p in files ? 'blob' : Object.keys(files).some(f => f.startsWith(p + '/')) ? 'tree' : null)
  const exec = {
    runtime: { dir: '/work/mrepos/boot' },
    // an execution context, standing in: the tree (a node its path here),
    // the log (kept: entries), a step run as it is
    node: async u => (kind(u) ? { type: kind(u), p: u } : null),
    children: async n => (n.type === 'blob' ? null : [...new Set(Object.keys(files).filter(f => f.startsWith(n.p + '/')).map(f => f.slice(n.p.length + 1).split('/')[0]))].sort().map(name => [name, { type: kind(`${n.p}/${name}`), p: `${n.p}/${name}` }])),
    bytes: async n => Buffer.from(JSON.stringify(files[n.p])),
    find: async p => (p in files ? Buffer.from(JSON.stringify(files[p])) : null),
    // a topic's records, as an execution selects and reads them: a path from the root
    select: async u => { const d = u.replace(/^\//, '').slice(0, -2); return Object.keys(files).filter(f => f.startsWith(d + '/') && !f.slice(d.length + 1).includes('/')).map(f => ['/' + f]) },
    read: async p => Buffer.from(JSON.stringify(files[p.replace(/^\//, '')])),
    // a URI read logically, as exec.xpath answers: the real query
    xpath: (uri, opts) => query(exec, Array.isArray(uri) ? uri : [uri], { mode: 'logical', ...opts }),
    log: function (level, event, line) { if (typeof line !== 'string') throw new Error('not a log entry: a line'); (this.entries ??= []).push({ level, event, line }) },
    step: async function (event, line, fn, level = 'verbose') { const r = await fn(); const said = typeof line === 'function' ? line(r) : line; if (typeof said !== 'string') throw new Error('not a log entry: a line'); (this.entries ??= []).push({ level, event, line: said }); return r },
    run: async (command, opts) => { executed.push(command); return { message: `Ran ${command.join(' ')} at ${(opts?.at ?? []).join('/')}.`, attachments: [] } },
    forward: (to, command) => { sent.push({ to, command }); return null }
  }
  return { exec, executed, sent }
}
const HOST = {
  'main/.layer.json': {},
  'main/notes.txt': 'a text',
  'main/host/.keep': '',
  'avro/variants/main/host.json': { type: 'haiccing/base-package-runtime/link' },
  'avro/shortcuts/main/host.json': { mrepo: 'local/host' },
  'avro/variants/links.json': { type: 'haiccing/base-package-runtime/link-index/record' },
  'avro/variants/protocols.json': { type: 'haiccing/base-package-protocol/active-protocols/record' },
  'links/1795312345678.json': { topic: '/links', key: null, offset: 1795312345678, headers: { valueType: 'haiccing/base-package-runtime/link-index' }, value: { links: [{ mount: 'avro/registry/link', uri: 'local/avro-registry' }, { mount: 'main/host', uri: 'local/host', at: 'host', folder: '../local/host' }] } },
  'main/swarms/.node.json': {},
  'main/swarms/swarm-1/.node.json': { state: 'started' },
  'main/swarms/swarm-2/.node.json': { state: 'stopped' }
}
const LINK = { at: 'host', mrepo: 'local/host', folder: '../local/host', dir: '/work/mrepos/local/host' }

test('what it provides: one protocol, haicc, its config and its action', (t) => {
  t.alike(Object.keys(mounted.protocols), ['haicc'], 'the package provides the haicc protocol, and no other')
  t.alike(Object.keys(mounted.actions), ['haicc'])
  t.alike(Object.keys(mounted.actions.haicc).sort(), Object.keys(mounted.protocols.haicc.actions).sort(), 'a function for every action configured, and no other')
})

test('its config, value by value: goto, the default action, at any position; script; mrepos', (t) => {
  const cfg = mounted.protocols.haicc
  t.is(cfg.package, 'haiccing/base-package-haicc', 'the package that brings it')
  t.ok(cfg.description, 'its description')
  t.is(cfg.default, 'goto', 'haicc alone is haicc/goto')
  t.alike(Object.keys(cfg).sort(), ['actions', 'default', 'description', 'package'], 'nothing else')
  t.alike(Object.keys(cfg.actions), ['goto', 'script', 'mrepos'], 'three actions')
  t.alike([cfg.actions.mrepos.uris, 'args' in cfg.actions.mrepos], [['**'], false], 'mrepos: its xpath where the URI is, no argument')
  t.alike([cfg.actions.script.uris, cfg.actions.script.args], [['**'], ['script']], 'script at any position, its URI where the lines run: its argument the lines')
  const goto = cfg.actions.goto
  t.alike(goto.uris, ['**'], 'at any position: the root, a shortcut, deeper')
  t.alike(goto.args, ['command?'], 'one argument, optional and named: the command that follows; none, the positions selected')
  t.ok(goto.description, 'its description')
  t.is(goto.command, true, 'the words after its URI are a command, passed on as written: a flag list among them is that command\'s')
  t.alike(Object.keys(goto).sort(), ['args', 'command', 'description', 'uris'], 'nothing else: no target, no states: not behind the service\'s door, the command that follows is checked where it is executed')
})

test('goto at the root: the command that follows executed here, its value returned', async (t) => {
  const { exec, executed, sent } = execution(HOST)
  const command = ['boot/deploy', 'host', 'haiccing/base-component-haicc']
  t.alike(await act('goto', exec, { uri: ['main', '.'], args: command }), { message: `Ran ${command.join(' ')} at main.`, attachments: [] }, 'what the command says; it stood at main')
  t.alike([executed, sent], [[command], []], 'executed once, as it was given; nothing sent on')
})

test('goto at a position inside main: executed there; a URI that selects: at each, a list', async (t) => {
  const { exec, executed, sent } = execution(HOST)
  t.alike(await act('goto', exec, { uri: ['main', 'swarms/swarm-1'], args: ['crud/read', '.'] }), { message: 'Ran crud/read . at main/swarms/swarm-1.', attachments: [] }, 'one position named: the command stands there, what it says as it is')
  t.alike(await act('goto', exec, { uri: ['main', 'swarms/*'], args: ['crud/read', '.'] }), { message: 'Run at 2 positions.\n\n== swarms/swarm-1\nRan crud/read . at main/swarms/swarm-1.\n\n== swarms/swarm-2\nRan crud/read . at main/swarms/swarm-2.', attachments: [] }, 'a selection: the command at each position, what each gave')
  t.is((await act('goto', exec, { uri: ['main', "swarms/*[state='stopped']"], args: ['service/start'] })).message.split('\n')[2], '== swarms/swarm-2', 'a filter on the nodes\' documents')
  t.is(await act('goto', exec, { uri: ['main', "swarms/*[state='gone']"], args: ['service/start'] }), "No position selected by swarms/*[state='gone']: nothing run.", 'nothing selected: said')
  t.alike([executed.length, sent], [4, []], 'nothing sent on')
})

test('goto at a shortcut: the command sent on to the mrepo linked there, with what is left of the URI', async (t) => {
  const { exec, executed, sent } = execution(HOST)
  const command = ['haicc', 'peer-1', 'service/start']
  t.is(await act('goto', exec, { uri: ['main', 'host'], args: command }), null, 'nothing returned here: the request waits for the linked mrepo\'s response')
  t.alike(sent, [{ to: LINK, command }], 'where it leads: the linked mrepo, its folder as its link\'s record says it; the command as it was, a haicc of its own included: commands chain')
  t.is(await act('goto', exec, { uri: ['main', 'host/swarms/*'], args: ['service/start'] }), null, 'a URI through the shortcut: sent on too')
  t.alike(sent[1], { to: LINK, command: ['haicc', 'swarms/*', 'service/start'] }, 'what is left of the URI a goto there, in front of the command')
  t.alike(executed, [], 'nothing of it executed here')
})

test('goto alone: the positions the URI selects, nothing read; a link\'s own position one of them', async (t) => {
  const { exec, executed, sent } = execution(HOST)
  t.is(await act('goto', exec, { uri: ['main', 'swarms/*'] }), 'swarms/swarm-1\nswarms/swarm-2', 'the positions, one a line')
  t.is(await act('goto', exec, { uri: ['main', 'host'], args: [] }), 'host', 'a link\'s own position: listed, not crossed')
  t.is(await act('goto', exec, { uri: ['main', "swarms/*[state='gone']"] }), "No position selected by swarms/*[state='gone'].", 'nothing selected: said')
  t.alike([executed, sent], [[], []], 'nothing executed, nothing sent on')
})

test('goto: what it refuses', async (t) => {
  const { exec, executed, sent } = execution(HOST)
  await t.exception(act('goto', exec, { uri: ['main', 'nowhere'], args: ['boot/deploy', 'peer-1'] }), /haicc nowhere: no node there/, 'a position named that is not there')
  await t.exception(act('goto', exec, { uri: ['main', 'notes.txt'], args: ['service/start'] }), /not a position/, 'a file is no position')
  await t.exception(act('goto', exec, { uri: ['main', '*'], args: ['service/start'] }), /not yet: it reaches a shortcut \(host\) among 2 positions; a command goes on from one shortcut at a time/, 'a shortcut beside other positions: not yet, said so')
  await t.exception(act('goto', exec, { uri: ['main', 'Host'], args: ['service/start'] }), /not canonical: Host \(host\)/, 'a URI that is not canonical')
  await t.exception(act('goto', exec, { uri: ['runtime/hooks'], args: ['service/start'] }), /not a position in main/)
  t.alike([executed, sent], [[], []], 'a refusal executes nothing and sends nothing')
})

test('script: the request waits for its lines, run where the URI points; resumed, what each gave', async (t) => {
  const { exec } = execution(HOST)
  const jobs = []
  const waiting = { ...exec, runtime: { dir: '/work/mrepos/boot', uri: 'local/boot' }, resumed: null, wait: job => { jobs.push(job); return null } }
  t.is(await act('script', waiting, { uri: ['main', '.'], args: ['service/initialise\nservice/start'] }), null, 'script: the request waits for its lines')
  t.is(jobs.length, 1, 'a job: its lines through the mrepo\'s own inbox')
  t.alike(await act('script', { ...waiting, resumed: { status: 'done', message: 'Ran 1 line at ..\n\n> service/start\nThe service is started: its state is started.', attachments: [] } }, { uri: ['main', '.'], args: ['x'] }), { message: 'Ran 1 line at ..\n\n> service/start\nThe service is started: its state is started.', attachments: [] }, 'resumed: what each line gave')
  await t.exception(act('script', waiting, { uri: ['main', '.'], args: ['# nothing'] }), /missing argument: script/, 'no command among the lines: refused')
})

test('mrepos: the install\'s registry consulted, read only; none there: an empty list', async (t) => {
  const work = mkdtempSync(join(tmpdir(), 'haicc-mrepos-'))
  try {
    const { exec } = execution(HOST)
    const here = { ...exec, runtime: { ...exec.runtime, work, uri: 'local/boot' } }
    t.is(await act('mrepos', here, { uri: ['main', '.'] }), '0 mrepos in the install\'s registry.', 'an empty registry: no mrepos')
    t.is(await act('mrepos', here, { uri: ['main', 'local/docs'] }), 'None of the install\'s 0 mrepos selected by local/docs.', 'one asked by its unique URI, not there: none')
    await t.exception(act('mrepos', { ...exec, runtime: { ...exec.runtime, work: null } }, { uri: ['main', '.'] }), /no work folder/, 'no work folder: said')
  } finally { rmSync(work, { recursive: true, force: true }) }
})

test('every action the config names was run here', (t) => {
  t.alike([...ran].sort(), Object.keys(mounted.protocols.haicc.actions).sort(), 'none left out: an action added without its test fails this')
  t.alike([...logged].sort(), Object.keys(mounted.protocols.haicc.actions).sort(), 'and each wrote into the request\'s log as it ran: an action that logs nothing fails this')
})
