// mrepos: haicc/mrepos [<xpath>], the install's mrepos as its registry
// holds them, read only (README.md beside it).
import fs, { existsSync, readdirSync, statSync } from 'bare-fs'
import { join, relative } from 'bare-path'
import { openRepo, p2pgitBackend } from 'mycelium-git'
import { query } from 'mycelium-xpath'
import { ask } from 'mrepo-base-runtime'
import { segmented, joined } from 'mycelium-uri'
import { MREPOS, IDENTITY, manifestOf } from 'mrepo-base-request'
import { latest } from 'mycelium-topic-folder'
import { linksOf, LINKS, MAIN } from 'mrepo-base-xpath'

// The registry: every mrepo's folder under mrepos/, by its unique URI, a
// path (no mrepo's folder inside another's: a folder with .git ends it).
// log: none (reads only; the action says what it found)
function registered (base, at = base) {
  if (!existsSync(at)) return []
  if (existsSync(join(at, '.git'))) return [relative(base, at)]
  return readdirSync(at).sort().filter(n => statSync(join(at, n)).isDirectory()).flatMap(n => registered(base, join(at, n)))
}

// An mrepo read from its folder: its unique URI (its identity; the boot
// mrepo's folder is mrepos/boot, its URI local/boot), the package that
// defines it (its packages manifest's last), its links (each child's
// unique URI and position in it, main's links of its index).
// log: none (reads only; the action says what it found)
async function readOf (dir) {
  const repo = openRepo(p2pgitBackend(join(dir, '.git'), { fs }))
  // its packages, its manifest's latest; its links, its index's latest,
  // main's (each child's unique URI and position in it)
  // catch: an mrepo without the layer: none
  const list = ((await manifestOf(repo).catch(() => null))?.packages ?? []).map(p => p.name)
  // catch: no links layer: no links
  const links = linksOf(await latest(repo, LINKS).catch(() => null)).filter(l => l.mount?.startsWith(`${MAIN}/`) && l.uri && l.at).map(l => ({ uri: l.uri, at: l.at }))
  // (its identity: its topic's latest record)
  return { uri: (await latest(repo, IDENTITY))?.value?.uri ?? null, package: list.at(-1) ?? null, links }
}

export async function mrepos (exec, { uri = ['.'] }) {
  const work = exec.runtime.work
  if (!work) throw new Error('no work folder: the install\'s registry is not here')
  const base = join(work, MREPOS)
  const folders = await exec.step('registry', r => `The install's registry read, ${base}: ${r.length} ${r.length === 1 ? 'folder' : 'folders'}.`, async () => registered(base))
  // each by its unique URI: its identity's, else its folder's path
  const read = {}
  const folder = {}
  for (const f of folders) { const r = await readOf(join(base, ...f.split('/'))); const u = r.uri ?? f; read[u] = r; folder[u] = join(base, ...f.split('/')) }
  const uris = Object.keys(read).sort()
  // positions from the mrepo asking, through the links, forward only: each
  // child's position its parent's, then its own
  const position = {}
  const me = exec.runtime.uri
  const walk = (u, at) => { for (const l of read[u]?.links ?? []) if (!(l.uri in position)) { position[l.uri] = at ? `${at}/${l.at}` : l.at; walk(l.uri, position[l.uri]) } }
  if (me) { position[me] = '.'; walk(me, '') }
  // each as a record; running: its runtime answering over its socket
  const records = {}
  await exec.step('records', r => `Each read, its runtime asked: ${Object.keys(r).length}.`, async () => {
    for (const u of uris) records[u] = { uri: u, position: position[u] ?? null, package: read[u].package, running: Boolean(await ask({ repo: folder[u], op: 'status', timeout: 2000 })) }
    return records
  })
  // the selection: the xpath, written where the URI is (main's prefix of a
  // request from outside not part of it), over the records, a node a
  // segment of their unique URIs, an mrepo's record its document; none,
  // or the position itself: every one
  const s = segmented(uri)
  const written = joined(s[0] === 'main' && s.length > 1 ? s.slice(1) : s)
  const text = written === '.' || written === 'main' ? null : written
  // What is said: a line each mrepo, its unique URI first, exact; where
  // it is from here, the package that defines it, whether it runs.
  const line = r => `${r.uri}${r.position ? ` at ${r.position}` : ', not reached from here'}, from ${r.package ?? 'no package'}, ${r.running ? 'running' : 'not running'}.`
  if (text === null) return [`${uris.length} ${uris.length === 1 ? 'mrepo' : 'mrepos'} in the install's registry.`, ...uris.map(u => line(records[u]))].join('\n')
  const tree = { children: {}, record: null }
  for (const u of uris) { let n = tree; for (const s of u.split('/')) n = n.children[s] ??= { children: {}, record: null }; n.record = records[u] }
  const { found } = await query({
    children: node => Object.entries(node.children),
    document: node => (node.record ? { position: node.record.position, package: node.record.package, running: node.record.running } : null)
  }, tree, text)
  const out = found.map(f => f.node?.record).filter(Boolean)
  return out.length ? [`${out.length} of the install's ${uris.length} mrepos selected by ${text}.`, ...out.map(line)].join('\n') : `None of the install's ${uris.length} mrepos selected by ${text}.`
}
