// A URI resolved on a context written here: its files by path, read as a
// repository's tree would be.
import test from 'brittle'
import { query as result, NODE, linkOf, linksOf, mountedAt, relinked, swarmOf, namespaceOf, uriOf, SHORTCUTS, LINKS, LINK_TYPE, LINK_INDEX_TYPE, MAIN } from '../index.js'

// (an execution context standing in: the tree, a node its path here; a
// file that may not be there; the log, kept; a step run as it is)
function context (files, dir = '/work/mrepos/boot') {
  const kind = p => (p in files ? 'blob' : Object.keys(files).some(f => f.startsWith(p + '/')) ? 'tree' : null)
  const asked = { children: 0, bytes: [] }
  const exec = {
    runtime: { dir },
    asked,
    // (a layer's root: its branches, as a running mrepo gives it; below it trees)
    node: async u => (kind(u) ? { type: kind(u) === 'tree' && !u.includes('/') ? 'branches' : kind(u), p: u } : null),
    children: async n => { asked.children++; return n.type === 'blob' ? null : [...new Set(Object.keys(files).filter(f => f.startsWith(n.p + '/')).map(f => f.slice(n.p.length + 1).split('/')[0]))].sort().map(name => [name, { type: kind(`${n.p}/${name}`), p: `${n.p}/${name}` }]) },
    bytes: async n => { asked.bytes.push(n.p); return Buffer.from(typeof files[n.p] === 'string' ? files[n.p] : JSON.stringify(files[n.p])) },
    find: async p => (p in files ? Buffer.from(JSON.stringify(files[p])) : null),
    // (a topic's records, as an execution selects and reads them: a path from the root)
    select: async u => { const d = u.slice(1, -2); return Object.keys(files).filter(f => f.startsWith(d + '/') && !f.slice(d.length + 1).includes('/')).map(f => ['/' + f]) },
    read: async p => Buffer.from(JSON.stringify(files[p.slice(1)])),
    log: function (level, event, line) { if (typeof line !== 'string') throw new Error('not a log entry: a line'); (this.entries ??= []).push({ level, event, line }) },
    step: async function (event, line, fn, level = 'verbose') { const r = await fn(); const said = typeof line === 'function' ? line(r) : line; if (typeof said !== 'string') throw new Error('not a log entry: a line'); (this.entries ??= []).push({ level, event, line: said }); return r }
  }
  return exec
}
// a query's result read to its end: what it selects, where it stopped, its metadata
const query = async (exec, uri, opts) => { const r = await result(exec, uri, opts); const found = await r.all(); const nodeset = r.metadata(); return { layer: r.layer, found, stopped: r.stopped(), ...(nodeset ? { nodeset } : {}) } }
const STREAM = 'haiccing/base-package-runtime/request/stream/record'
const files = () => ({
  'main/.layer.json': {},
  'main/.node.json': { name: 'boot' },
  'main/swarms/.node.json': {},
  'main/swarms/swarm-1/.node.json': { name: 'sam', size: 3, state: 'started', owner: { name: 'ann', publicKey: 'k1' } },
  'main/swarms/swarm-1/nodes/.node.json': {},
  'main/swarms/swarm-1/nodes/peer-1/.node.json': { state: 'started' },
  'main/swarms/swarm-2/.node.json': { name: 'tom', size: 1, state: 'stopped' },
  'main/swarms/notes/readme': 'a text',
  'main/host/.node.json': {},
  'avro/variants/main/host.json': { type: 'haiccing/base-package-runtime/link' },
  'avro/shortcuts/main/host.json': { mrepo: 'local/host' },
  'main/peer/.node.json': {},
  'avro/variants/main/peer.json': { type: 'haiccing/base-package-runtime/link' },
  'avro/shortcuts/main/peer.json': { mrepo: 'swarm-1/peer' },
  'main/old/.node.json': {},
  'main/old/.shortcuts.json': [{ mrepo: 'local/old', link: 'k-old' }],
  'avro/shortcuts/main/empty.json': { mrepo: 'local/empty' },
  'links/1795312345600.json': { topic: '/links', key: null, offset: 1795312345600, timestamp: '2026-11-30T00:00:00.000Z', headers: { valueType: 'haiccing/base-package-runtime/link-index' }, value: { links: [{ mount: 'avro/registry/link', uri: 'local/avro-registry' }] } },
  'links/1795312345678.json': { topic: '/links', key: null, offset: 1795312345678, timestamp: '2026-11-30T00:00:00.000Z', headers: { valueType: 'haiccing/base-package-runtime/link-index' }, value: { links: [{ mount: 'avro/registry/link', uri: 'local/avro-registry' }, { mount: 'main/host', uri: 'local/host', at: 'host', how: 'deployed', folder: '../local/host', package: 'haiccing/x' }] } },
  'main/records/.node.json': {},
  'main/records/local/.node.json': {},
  'main/records/local/host/.node.json': { uri: 'local/host', at: 'host', how: 'deployed', folder: '../local/host', package: 'haiccing/x' },
  'main/empty/.node.json': {},
  'runtime/service.json': { state: 'started' },
  'request/done/r1.json': { key: 'r1', value: { uri: 'main/host' } }
})
const at = r => r.found.map(f => [f.at, f.kind])
const HOST = { at: 'host', mrepo: 'local/host', folder: '../local/host', dir: '/work/mrepos/local/host' }

test('query: what a URI selects, each a reference with what it is', async (t) => {
  const exec = context(files())
  t.alike(at(await query(exec, ['main', '.'])), [['.', 'node']], 'main, the root position: the layer is a node')
  t.alike(at(await query(exec, ['main', 'swarms/swarm-1'])), [['swarms/swarm-1', 'node']], 'a node: a folder holding its document')
  t.alike(at(await query(exec, ['main', 'swarms/*'])), [['swarms/notes', 'folder'], ['swarms/swarm-1', 'node'], ['swarms/swarm-2', 'node']], 'a folder without a document is none; what is hidden is not selected')
  t.alike(at(await query(exec, ['main', '*'])), [['empty', 'node'], ['host', 'node'], ['old', 'node'], ['peer', 'node'], ['records', 'node'], ['swarms', 'node']], 'the layer\'s own config, .layer.json at its root, is no child of it: hidden by its name')
  t.alike(at(await query(exec, ['main', 'swarms', 'swarm-1', '.'])), [['swarms/swarm-1', 'node']], 'written at a position: the segments together')
  t.alike(at(await query(exec, ['main', 'nowhere/x'])), [], 'nothing there: nothing')
  t.alike(await query(exec, ['help', 'x']), { layer: 'help', found: [], stopped: [], nodeset: { logical: { query: 'x', mode: 'physical', layer: 'help' }, physical: { type: 'tree' }, fixed: null, reached: null, done: true, last: null } }, 'no such layer: nothing, an XPathRequest with nothing in it')
  const r = await query(exec, ['main', 'swarms/swarm-1'])
  t.alike([r.layer, r.found[0].node, r.stopped], ['main', { type: 'tree', p: 'main/swarms/swarm-1' }, []], 'the node as the tree gave it')
  // a node by its structure: a variant at its position, its folder kept by .keep
  const SWARM = 'haiccing/base-package-swarm/swarm'
  const kinded = context({ ...files(), 'main/teams/.keep': '', 'main/teams/blue/.keep': '', 'avro/variants/main/teams/blue.json': { type: SWARM } })
  t.alike((await query(kinded, ['main', 'teams/*'])).found.map(f => [f.at, f.kind, f.variant]), [['teams/blue', 'node', SWARM]], 'a folder with a variant: a node, its variant on its reference (structure, in the avro layer)')
  t.alike(at(await query(kinded, ['main', 'teams'])), [['teams', 'folder']], 'a folder holding only .keep: a plain position, a folder; .keep hidden')
  t.alike(((r1) => [r1.kind, r1.variant])((await query(kinded, ['main', 'swarms/swarm-1'])).found[0]), ['node', undefined], 'no variant there: none on its reference; a node by its .node.json still (until a node\'s data is records)')
  t.alike((await query(exec, ['main', 'swarms/swarm-1/owner/name'])).found, [{ at: 'swarms/swarm-1/owner/name', kind: 'value', value: 'ann' }], 'inside a node\'s document: a value')
  t.alike(at(await query(exec, ['runtime/service.json'])), [['service.json', 'file']], 'the mrepo\'s own: the layer first; a file')
  t.alike((await query(exec, ['request/done/r1.json/value/uri'])).found, [{ at: 'done/r1.json/value/uri', kind: 'value', value: 'main/host' }], 'a file that is a document goes on below it')
  t.alike((await query(exec, ['main', 'swarms/swarm-1/owner/public-key'])).found, [{ at: 'swarms/swarm-1/owner/public-key', kind: 'value', value: 'k1' }], 'a data name in its URI form: publicKey is public-key')
  t.alike(at(await query(exec, ['main', "swarms/*[owner/public-key='k1']"])), [['swarms/swarm-1', 'node']], 'in a filter too')
  await t.exception(query(exec, ['main', "swarms/*[owner/publicKey='k1']"]), /bad filter .*'K': a name in a filter is written as in a URI/, 'as it is stored: no valid URI, refused by the URI\'s own validation')
  t.alike((await query(exec, ['main', 'swarms/*[2]'])).found.map(f => f.at), ['swarms/swarm-1'], 'a position: in the tree\'s order')
  await t.exception(query(exec, ['.']), /not a node: \. \(the mrepo itself; a layer first: main\)/)
  await t.exception(query(exec, ["main[x='1']"]), /not a layer: main\[x='1'\]/)
  await t.exception(query(exec, 'main/host'), /not a URI: its segments, an array/)
  await t.exception(query(exec, ['main', '/host']), /not a relative URI/)
  await t.exception(query(exec, ['main', 'swarms/*[count(*)>1]']), /not a function of this phase: count/, 'what the engine refuses')
})

test('query: filters read the documents', async (t) => {
  const exec = context(files())
  t.alike(at(await query(exec, ['main', "swarms/*[state='started']"])), [['swarms/swarm-1', 'node']])
  t.alike(at(await query(exec, ['main', "swarms/*[size<2 or owner/name='ann']/nodes/*"])), [['swarms/swarm-1/nodes/peer-1', 'node']])
  t.alike(at(await query(exec, ['main', "swarms/*[readme='a text']"])), [['swarms/notes', 'folder']], 'a file that is a text: its value')
  t.alike(at(await query(exec, ['main', "[name='boot']/swarms"])), [['swarms', 'node']], 'a filter in front: the layer itself filtered')
  t.alike(at(await query(exec, ["request/done/*[value/uri='main/host']"])), [['done/r1.json', 'file']], 'records: each file its own document')
  t.alike(at(await query(exec, ['request', 'done/*'])), [['done/r1.json', 'file']], 'at another layer: its segments the same way')
  const bad = context({ ...files(), 'main/swarms/swarm-2/.node.json': '{not json' })
  await t.exception(query(bad, ['main', "swarms/*[state='started']"]), /not a document: main\/swarms\/swarm-2\/\.node\.json/)
})

test('query: a link, by its variant: found as one, and where the URI stops, in either reading', async (t) => {
  const exec = context(files())
  t.alike((await query(exec, ['main', 'host'])).found, [{ at: 'host', kind: 'node', node: { type: 'tree', p: 'main/host' }, variant: LINK_TYPE, shortcut: HOST }], 'the link itself: its shortcut, and where it leads on this machine, read from its link in the index at its mount')
  t.alike((await query(context(files()), ['main', 'host/swarms/*'], { mode: 'logical' })).stopped, [{ at: 'host', rest: 'swarms/*', shortcut: HOST }], 'read logically: the same chunk end')
  t.alike(await query(exec, ['main', 'host/swarms/*']), { layer: 'main', found: [], stopped: [{ at: 'host', rest: 'swarms/*', shortcut: HOST }], nodeset: { logical: { query: 'host/swarms/*', mode: 'physical', layer: 'main' }, fixed: null, reached: 'end', physical: { type: 'tree' }, done: true, last: 'host/swarms/*' } }, 'a URI through it: stopped there, with what is left; its node set said: what was asked, how it was read')
  t.alike((await query(exec, ['main', "host[state='started']/x"])).stopped.map(s => s.rest), ["[state='started']/x"], 'a filter on it goes with it: its document is elsewhere')
  const all = await query(exec, ['main', '*/*'])
  t.alike([at(all), all.stopped.map(s => [s.at, s.rest])], [[['records/local', 'node'], ['swarms/notes', 'folder'], ['swarms/swarm-1', 'node'], ['swarms/swarm-2', 'node']], [['host', '*'], ['peer', '*']]], 'beside ordinary nodes: both said')
  t.alike((await query(exec, ['main', 'empty'])).found.map(f => f.shortcut), [undefined], 'a shortcut with no variant naming link: an ordinary node (the variant ends the chunk)')
  t.alike((await query(exec, ['main', 'old/x'])).stopped, [], 'a hidden .shortcuts.json, the form of before: not read, an ordinary node')
  t.alike((await query(context({ ...files(), 'runtime/far/.node.json': {}, 'avro/variants/runtime/far.json': { type: LINK_TYPE }, 'avro/shortcuts/runtime/far.json': { mrepo: 'local/far' } }), ['runtime', 'far/x'])).stopped, [], 'a link mounted outside main: no chunk end there (structure read for main only, a known issue)')
  t.alike((await query(exec, ['main', 'peer'])).found[0].shortcut, { at: 'peer', mrepo: 'swarm-1/peer', folder: null, dir: null }, 'a link with no link in the index here: where it leads is not known')
  t.is((await query({ ...exec, runtime: undefined }, ['main', 'host'])).found[0].shortcut.dir, null, 'no folder in the context: none')
  t.alike(linkOf(exec, 'swarms/x', { mrepo: 'swarm-1/x' }, null), { at: 'swarms/x', mrepo: 'swarm-1/x', folder: null, dir: null }, 'linkOf: no link: where it leads is not known')
  t.alike((await query(context(Object.fromEntries(Object.entries(files()).filter(([k]) => !k.startsWith('links/')))), ['main', 'host'])).found[0].shortcut.folder, null, 'no links layer: the link\'s folder none')
  t.alike((await query(exec, ['main', "records/local/*[how='deployed']"])).found.map(f => [f.at, f.kind]), [['records/local/host', 'node']], 'nodes by what their documents say, a path deep: queried as any')
})

test('the links: one topic, the index, every link with its mount point; pure on a record of it: a link by its mount, changed by an array of changes, the next record returned', async (t) => {
  const exec = context(files())
  const latest = files()['links/1795312345678.json']
  t.is(LINKS, '/links', 'the links layer, one topic')
  t.alike(linksOf(latest).map(l => l.mount), ['avro/registry/link', 'main/host'], 'every link of a record')
  t.alike([mountedAt(latest, 'main/host')?.uri, mountedAt(latest, 'main/none'), mountedAt(null, 'main/host')], ['local/host', null, null], 'a link by its mount; none: null')
  const rec = relinked(latest, [{ key: 'main/peer', value: { uri: 'local/peer', at: 'peer' } }, { key: 'main/host', value: null }])
  t.alike([rec.topic, rec.headers.valueType, rec.value.links.map(l => l.mount)], ['/links', LINK_INDEX_TYPE, ['avro/registry/link', 'main/peer']], 'one added at its mount, one removed by it; a record of the index type')
  t.alike(relinked(latest, [{ key: 'main/host', value: { uri: 'local/host', at: 'host', runtime: { pid: 1 } } }]).value.links.find(l => l.mount === 'main/host').runtime, { pid: 1 }, 'one at a mount there already: replaced')
  t.alike([linksOf(null), linksOf({ value: null })], [[], []], 'no index, a tombstone: none')
  t.alike((await query(exec, ['links', "*/value/links[uri='local/host']/at"])).found.map(f => f.value), ['host'], 'a query in the record form, for the mrepo\'s own lookups: over the topic\'s records (every one, not only the latest: a known issue)')
})

test('query: measured: its rounds through the context\'s step; a listing asked once', async (t) => {
  const exec = context(files())
  await query(exec, ['main', "swarms/*[state='started']/nodes/*"])
  t.alike(exec.entries.map(e => e.event), ['query', 'segment', 'filter', 'segment', 'batch'], 'each round a step, an entry each')
  t.ok(exec.entries[1].line.includes('in 1') && exec.entries[1].line.includes('out 3'), `a round's facts in its line: ${exec.entries[1].line}`)
  t.is(exec.entries.at(-1).line, "logical swarms/*[state='started']/nodes/*, mode physical, type tree, from null, physical swarms/*[state='started']/nodes/*. Returned 1.", 'the node set\'s batch: the physical query that fetched it, a plain tree\'s the logical one')
  t.is(exec.entries[0].line, "Query main/swarms/*[state='started']/nodes/*, read as it is stored.", 'the query, when its result is made: its URI, how it is read; what it fetches follows, as it is read')
  t.alike(exec.asked.bytes.filter(p => p.endsWith(NODE)).sort(), ['main/swarms/swarm-1/.node.json', 'main/swarms/swarm-2/.node.json'], 'the documents of the nodes filtered, each once')
  t.is(MAIN, 'main')
})

test('the paths: where shortcuts are registered, a link\'s type, the unique URIs', (t) => {
  t.is(SHORTCUTS, '/avro/shortcuts', 'structure, in the avro layer')
  t.is(LINK_TYPE, 'haiccing/base-package-runtime/link', 'the type a link\'s variant names')
  t.is(swarmOf('local/boot'), 'local')
  t.is(swarmOf('boot'), 'local', 'no swarm: local')
  t.is(uriOf('local/boot', 'host'), 'local/host', 'what the boot mrepo creates: local/<name>')
  t.is(uriOf('swarm-1/peer-1', 'x'), 'swarm-1/x')
  t.is(namespaceOf('haiccing/base-package-crud/howto/query/boot'), 'haiccing/base-package-crud/howto/query', 'a namespace a path: all but the name')
  t.is(namespaceOf('boot'), 'local', 'no namespace: local')
  t.is(uriOf('haiccing/base-package-crud/howto/query/boot', 'host'), 'haiccing/base-package-crud/howto/query/host', 'what a how-to\'s boot deploys: beside it, in its namespace')
})

test('query: hidden is the name\'s rule, a name starting with a dot; no name singled out', async (t) => {
  const exec = context({ 'runtime/.layer.json': {}, 'runtime/layer.json': { not: 'a config' }, 'runtime/service.json': { state: 'booted' }, 'runtime/.other.json': {} })
  const found = (await query(exec, ['runtime', '*'])).found.map(f => [f.at, f.kind])
  t.alike(found, [['layer.json', 'file'], ['service.json', 'file']], 'a file named layer.json is data like any other; what starts with a dot is not selected, whatever it is')
})

test('query: a streaming layer read as it is stored: a batch by its folder, its positions and its names; no record opened', async (t) => {
  // request/done as stored: a record a file named by its offset, in folders by its digits
  const record = (offset, protocol) => ({ topic: '/request/done', offset, value: { topic: null, offset, value: { protocol, action: 'x' } } })
  const stored = { 'request/done/.layer.json': { mode: 'non-atomic' }, 'avro/variants/request/done.json': { type: STREAM } }
  const offsets = [1795312345678, 1795312345679, 1795312399999, 1795399999999, 1795400000000, 1795400000001, 1795400000002, 1795400000003]
  offsets.forEach((o, i) => { stored[`request/done/${String(o).slice(0, 5)}/${String(o).slice(0, 6)}/${o}.json`] = record(o, i % 2 ? 'crud' : 'boot') })
  const names = async uri => { const exec = context(stored); const r = await query(exec, ['request', uri]); return { at: r.found.map(f => f.at.slice(f.at.lastIndexOf('/') + 1)), read: exec.asked.bytes.filter(p => p.endsWith('.json') && !p.endsWith('.layer.json')) } }
  t.alike((await names('done/*/*/*')).at, offsets.map(o => `${o}.json`), 'every record, in the order they arrived: its offsets')
  // the latest folder, the latest of it
  t.alike((await names('done/*[last()]/*[last()]/*')).at, ['1795400000000.json', '1795400000001.json', '1795400000002.json', '1795400000003.json'], 'the latest folder')
  const latest = await names('done/*[last()]/*[last()]/*[position()>last()-2]')
  t.alike(latest.at, ['1795400000002.json', '1795400000003.json'], 'a batch: the latest two of the latest folder')
  t.alike(latest.read, [], 'by positions alone: no record opened')
  // the batch before a point: by name, then by position
  const before = await names("done/17954/179540/*[name()<'1795400000002'][position()>last()-2]")
  t.alike(before.at, ['1795400000000.json', '1795400000001.json'], 'the two before an offset, in one folder: its name compared as text')
  t.alike(before.read, [], 'by names and positions: no record opened')
  t.alike((await names("done/17953/179531/*[name()>'1795312345678.json'][position()<=1]")).at, ['1795312345679.json'], 'the next after an offset: read forward')
  t.alike((await names('done/*[position()<last()]/*/*')).at.length, 4, 'the folders before the latest')
  // one record, by its offset: its place said by its digits
  t.alike((await names('done/17953/179539/1795399999999.json')).at, ['1795399999999.json'], 'one record, by its offset')
  // and by its data, where it has to be opened
  const crud = await names("done/*/*/*[value/value/protocol='crud']")
  t.alike([crud.at.length, crud.read.length], [4, 8], 'by its data: every record opened')
  const bounded = await names("done/*[last()]/*[last()]/*[position()>last()-2][value/value/protocol='crud']")
  t.alike([bounded.at, bounded.read.length], [['1795400000003.json'], 2], 'a batch first, then its data: only the batch opened')
})

test('query: a topic read logically: its records, the latest first, by their addresses; how it is stored hidden, its physical queries in the log', async (t) => {
  const record = (offset, protocol) => ({ topic: '/request/done', offset, value: { topic: null, offset, value: { protocol, action: 'x' } } })
  const stored = { 'request/done/.layer.json': { mode: 'non-atomic' }, 'avro/variants/request/done.json': { type: STREAM }, 'request/pending/default/.layer.json': { mode: 'non-atomic' }, 'request/pending/default/1795400000009.json': record(1795400000009, 'crud') }
  const offsets = [1795312345678, 1795312345679, 1795312399999, 1795399999999, 1795400000000, 1795400000001, 1795400000002, 1795400000003]
  offsets.forEach((o, i) => { stored[`request/done/${String(o).slice(0, 5)}/${String(o).slice(0, 6)}/${o}.json`] = record(o, i % 2 ? 'crud' : 'boot') })
  const exec = context(stored)
  const all = await query(exec, ['request', 'done/*'], { mode: 'logical', batch: 3 })
  t.alike(all.found.map(f => f.at), [...offsets].reverse().map(o => `done/*[@offset=${o}]`), 'every record, from the latest back, each by its address: no folder of its storage, no file\'s name')
  t.ok(all.found.every(f => f.kind === 'file' && typeof f.content === 'function' && !('node' in f)), 'each a record: its file behind it, its contents not handed out')
  const lazy = context(stored)
  const [latest] = await (await result(lazy, ['request', 'done/*'], { mode: 'logical', batch: 3 })).take(1)
  const records = () => lazy.asked.bytes.filter(p => /\/\d{13}\.json$/.test(p)).length
  t.is(records(), 0, 'no record loaded before it is accessed')
  t.alike((await latest.content()).offset, offsets.at(-1), 'its contents loaded on access: the record')
  await latest.content()
  t.is(records(), 1, 'loaded once')
  t.alike({ ...all.nodeset, last: null }, { logical: { query: 'done/*', mode: 'logical', layer: 'request' }, fixed: 1795400000003, reached: 'end', physical: { levels: [5, 6], batch: 3, type: 'offset-files', topic: 'done', extension: 'json', variant: STREAM }, done: true, last: null }, 'its metadata: the request, fixed at the latest offset, its storage, the variant that said it is a stream\'s')
  t.ok(all.nodeset.last.startsWith('done/'), 'and the last physical query run for it')
  const batches = exec.entries.filter(e => e.event === 'batch')
  t.alike(batches.slice(0, 2).map(e => [e.line.includes('physical done/*[last()]/*[last()]/*[last()]') || e.line.includes("physical done/17954/179540/*[name()<='1795400000003.json'][position()>last()-3]"), Number(e.line.match(/Returned (\d+)\.$/)[1]), e.line.includes('fixes true')]), [[true, 1, true], [true, 3, false]], 'its physical queries in the log: what fixed it, then its batches')
  t.ok(batches.every(e => e.line.startsWith('logical done/*, mode logical, type offset-files')), 'each with the logical query it stood for')
  t.alike(exec.asked.bytes.filter(p => /\/\d{13}\.json$/.test(p)), [], 'no record opened to list them')
  // what is asked of the records: their data, a path into them, their own offset
  const crud = await query(context(stored), ['request', "done/*[value/value/protocol='crud']"], { mode: 'logical', batch: 3 })
  t.alike(crud.found.map(f => f.at), [1795400000003, 1795400000001, 1795399999999, 1795312345679].map(o => `done/*[@offset=${o}]`), 'by their data')
  const one = await query(context(stored), ['request', 'done/*[@offset=1795399999999]'], { mode: 'logical', batch: 3 })
  t.alike(one.found.map(f => f.at), ['done/*[@offset=1795399999999]'], 'a record by its address, as an answer says it: read back')
  const value = await query(context(stored), ['request', 'done/*[@offset=1795399999999]/value/value/protocol'], { mode: 'logical', batch: 3 })
  t.alike(value.found, [{ at: 'done/*[@offset=1795399999999]/value/value/protocol', kind: 'value', value: 'crud' }], 'a field of it')
  // what is no topic reads the same either way; the physical reading as before
  t.alike((await query(context(stored), ['request', 'pending/default/*'], { mode: 'logical', batch: 3 })).found.map(f => f.at), ['pending/default/1795400000009.json'], 'a plain tree: as it is, logical or not')
  t.alike((await query(context(stored), ['request', 'done/*'])).found.map(f => f.at), ['done/17953', 'done/17954'], 'physically: its folders')
  // an offset as an index: handed to the storage's generator
  const byOffset = context(stored)
  await query(byOffset, ['request', 'done/*[@offset=1795399999999]'], { mode: 'logical', batch: 3 })
  t.alike(byOffset.entries.filter(e => e.event === 'batch').map(e => e.line.match(/physical (.*?)(?:, [a-z]+ |\. Returned)/)[1]), ['done/*[last()]/*[last()]/*[last()]', "done/17953/179539/*[name()='1795399999999.json']"], 'one record by its offset: what fixed the node set, then a scan of its folder; nothing else')
  t.alike((await query(context(stored), ['request', 'done/*[@offset>1795400000000]'], { mode: 'logical', batch: 3 })).found.length, 3, 'after a pointer')
  // a query says where, never how many: the reader of its result takes what it wants
  await t.exception(query(context(stored), ['request', 'done/*[last()]'], { mode: 'logical', batch: 3 }), /a position is no part of a topic's query/)
  t.alike((await (await result(context(stored), ['request', 'done/*'], { mode: 'logical' })).take(2)).map(f => f.at), ['done/*[@offset=1795400000003]', 'done/*[@offset=1795400000002]'], 'the latest two: taken from the result')
  // a topic that is its layer
  const inbox = { 'inbox/.layer.json': { mode: 'non-atomic' }, 'avro/variants/inbox.json': { type: STREAM }, 'inbox/17954/179540/1795400000000.json': record(1795400000000, 'crud') }
  t.alike((await query(context(inbox), ['inbox', '*'], { mode: 'logical' })).found.map(f => f.at), ['*[@offset=1795400000000]'], 'the layer itself the topic')
  t.alike((await query(context({ 'inbox/.layer.json': {}, 'avro/variants/inbox.json': { type: STREAM } }), ['inbox', '*'], { mode: 'logical' })).found, [], 'nothing in it: nothing')
})

test('result: a URI\'s result as an iterator: the next reference asked for, slices fetched under the hood, a reader takes what it wants', async (t) => {
  const record = offset => ({ topic: '/request/done', offset, value: { topic: null, offset, value: { protocol: 'crud' } } })
  const stored = { 'request/done/.layer.json': { mode: 'non-atomic' }, 'avro/variants/request/done.json': { type: STREAM } }
  const offsets = [1795312345678, 1795399999999, 1795400000000, 1795400000001, 1795400000002]
  for (const o of offsets) stored[`request/done/${String(o).slice(0, 5)}/${String(o).slice(0, 6)}/${o}.json`] = record(o)
  const exec = context(stored)
  const r = await result(exec, ['request', 'done/*'], { mode: 'logical', batch: 2 })
  const batches = () => exec.entries.filter(e => e.event === 'batch' && !e.line.includes('fixes true')).length
  t.alike([r.layer, r.metadata().reached, batches()], ['request', null, 0], 'made: fixed, nothing read, no slice fetched')
  const next = await r.iterateNext()
  t.alike([next.at, next.kind, typeof next.content], ['done/*[@offset=1795400000002]', 'file', 'function'], 'the next reference: a record at its logical address, its file behind it, not read')
  t.is(batches(), 1, 'one slice fetched')
  t.alike((await r.take(2)).map(f => f.at), ['done/*[@offset=1795400000001]', 'done/*[@offset=1795400000000]'], 'take(2): on, across a slice, under the hood')
  t.is(r.metadata().done, false, 'more there: not read, not fetched')
  t.absent(exec.entries.some(e => e.event === 'batch' && e.line.includes('179531')), 'the oldest folder not touched: two slices fetched, the reader stopped')
  t.alike((await r.all()).map(f => f.at), ['done/*[@offset=1795399999999]', 'done/*[@offset=1795312345678]'], 'all(): what is left')
  t.alike([await r.iterateNext(), r.metadata().done], [null, true], 'at the end: null')
  // ascending: the same topic from its earliest on; from a pointer on
  const up = await result(context(stored), ['request', 'done/*[@offset>1795399999999]'], { mode: 'logical', ascending: true, batch: 2 })
  t.alike((await up.all()).map(f => f.at), ['done/*[@offset=1795400000000]', 'done/*[@offset=1795400000001]', 'done/*[@offset=1795400000002]'], 'ascending, after a pointer: what arrived since, in the order it arrived')
  t.is(up.metadata().logical.ascending, true, 'its direction in its metadata')
  // a plain tree, and no such layer: the same object
  const plain = await result(context(files()), ['main', 'swarms/*'])
  t.alike([(await plain.iterateNext()).at, (await plain.all()).length], ['swarms/notes', 2], 'a plain tree: iterated the same way')
  const none = await result(context(files()), ['help', 'x'])
  t.alike([await none.iterateNext(), await none.all(), none.stopped()], [null, [], []], 'no such layer: nothing to iterate')
})

test('history: an XPathRequest\'s whole history, a topic\'s reading and a plain tree\'s; each physical query timed here, the fixing one first', async (t) => {
  const record = offset => ({ topic: '/request/done', offset, value: { topic: null, offset, value: { protocol: 'crud' } } })
  const stored = { 'request/done/.layer.json': { mode: 'non-atomic' }, 'avro/variants/request/done.json': { type: STREAM } }
  for (const o of [1795400000000, 1795400000001, 1795400000002]) stored[`request/done/${String(o).slice(0, 5)}/${String(o).slice(0, 6)}/${o}.json`] = record(o)
  const topic = await result(context(stored), ['request', 'done/*'], { mode: 'logical', batch: 2 })
  await topic.take(1)
  const h = topic.complete()
  t.alike([h.query, h.mode, h.type, h.layer, h.ascending, h.fixed], ['done/*', 'logical', 'offset-files', 'request', false, 1795400000002], 'what was asked, how it was read, fixed at its latest offset')
  t.alike([h.queries[0].fixes, h.queries[0].count, h.queries[0].from], [true, 1, null], 'the fixing query its first: it found the latest')
  t.alike(h.queries.slice(1).map(q => [q.fixes, q.count]), [[false, 2]], 'then a slice of two, for the one taken')
  t.ok(h.queries.every(q => typeof q.ms === 'number' && q.ms >= 0), 'each timed here')
  t.alike([h.read, h.ended], [1, 'left'], 'one read, let go before its end')
  const plain = await result(context(files()), ['main', 'swarms/*'])
  await plain.all()
  const p = plain.complete()
  t.alike([p.mode, p.type, p.fixed, p.queries.length, p.queries[0].fixes, p.queries[0].count, p.read, p.ended], ['physical', 'tree', null, 1, false, 3, 3, 'read'], 'a plain tree: one physical query, the logical one; not fixed; read to its end')
  t.alike(plain.complete(), p, 'completed once: its history the same after')
})

test('a flat topic by its variant: its records in its folder itself, the latest first; a field of each; no variant, a folder; its folder absent, a topic with no record', async (t) => {
  const record = (offset, state) => ({ topic: '/runtime/service-state', offset, headers: { valueType: 'haiccing/base-package-service/service-state' }, value: { state } })
  const stored = {
    'runtime/.layer.json': { mode: 'atomic' },
    'runtime/service-state/1795400000001.json': record(1795400000001, 'booted'),
    'runtime/service-state/1795400000003.json': record(1795400000003, 'started'),
    'runtime/service-state/1795400000002.json': record(1795400000002, 'initialised'),
    'runtime/notes/a.json': { n: 1 },
    'avro/variants/runtime/service-state.json': { type: 'haiccing/base-package-service/service-state/record' }
  }
  const exec = context(stored)
  const r = await result(exec, ['runtime', 'service-state/*'], { mode: 'logical' })
  const [latest] = await r.take(1)
  t.alike([latest.at, (await latest.content()).value.state], ['service-state/*[@offset=1795400000003]', 'started'], 'take(1): its latest record')
  t.alike((await r.all()).map(x => x.at), ['service-state/*[@offset=1795400000002]', 'service-state/*[@offset=1795400000001]'], 'then the rest, from the latest back')
  t.alike([r.metadata().logical.mode, r.metadata().physical.type, r.metadata().fixed, r.metadata().physical.variant], ['logical', 'topic-folder', 1795400000003, 'haiccing/base-package-service/service-state/record'], 'read logically, a flat topic by its variant, fixed at its latest')
  const states = await (await result(context(stored), ['runtime', 'service-state/*/value/state'], { mode: 'logical' })).all()
  t.alike(states.map(s => s.value), ['started', 'initialised', 'booted'], 'a field of each record, the latest first')
  const up = await (await result(context(stored), ['runtime', 'service-state/*'], { mode: 'logical', ascending: true })).all()
  t.alike(up.map(x => x.at.slice(-14, -1)), ['1795400000001', '1795400000002', '1795400000003'], 'ascending: from the earliest on')
  const one = await (await result(context(stored), ['runtime', 'service-state/*[@offset=1795400000002]'], { mode: 'logical' })).all()
  t.alike(one.map(x => x.at), ['service-state/*[@offset=1795400000002]'], 'one by its offset')
  const plain = await (await result(context(stored), ['runtime', 'notes/*'], { mode: 'logical' })).all()
  t.alike([plain.map(x => x.at)], [['notes/a.json']], 'no variant: a folder, read as it is')
  // a flat topic that is its layer (the links' index, the active protocols)
  const links = { 'links/.layer.json': { mode: 'atomic' }, 'links/1795400000001.json': { offset: 1795400000001, value: { links: [] } }, 'links/1795400000002.json': { offset: 1795400000002, value: { links: [{ uri: 'local/host' }] } }, 'avro/variants/links.json': { type: 'haiccing/base-package-runtime/link-index/record' } }
  const index = await result(context(links), ['links', '*'], { mode: 'logical' })
  const [now] = await index.take(1)
  t.alike([now.at, (await now.content()).value.links, index.metadata().physical.type], ['*[@offset=1795400000002]', [{ uri: 'local/host' }], 'topic-folder'], 'a flat topic that is its layer: its latest first')
  // a topic whose folder is not there yet, its variant laid: a topic with no record, not a plain tree
  const laidOnly = { 'runtime/.layer.json': { mode: 'atomic' }, 'runtime/identity/1795400000001.json': { offset: 1795400000001, value: {} }, 'avro/variants/runtime/hooks.json': { type: 'haiccing/base-package-runtime/hooks/record' }, 'avro/variants/avro/registry/link.json': { type: 'haiccing/base-package-runtime/link/record' }, 'avro/.layer.json': { mode: 'atomic' } }
  const hooks = await result(context(laidOnly), ['runtime', 'hooks/*'], { mode: 'logical' })
  t.alike([hooks.metadata().logical.mode, hooks.metadata().physical.type, await hooks.all()], ['logical', 'topic-folder', []], 'its folder absent: a topic, nothing in it')
  const deep = await result(context(laidOnly), ['avro', 'registry/link/*'], { mode: 'logical' })
  t.alike([deep.metadata().logical.mode, await deep.all()], ['logical', []], 'two levels absent: a topic all the same')
  const bare = await result(context(laidOnly), ['runtime', 'notes/*'], { mode: 'logical' })
  t.alike([bare.metadata().logical.mode, await bare.all()], ['physical', []], 'no variant, no folder: a plain tree, nothing in it')
  const noLayer = await result(context(laidOnly), ['protocols', '*'], { mode: 'logical' })
  t.alike(await noLayer.all(), [], 'an absent layer: none')
})
