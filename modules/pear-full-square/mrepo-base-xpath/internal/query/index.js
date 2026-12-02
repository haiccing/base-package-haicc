// query: a request's URI resolved to what it selects in this mrepo, each a
// reference, and where it stopped at a shortcut (README.md beside it).
import { query as select, XPathRequest } from 'mycelium-xpath'
import { next, took, addressOf } from 'mycelium-xpath-physical'
import { segmented, joined, stepsOf, isName, unslashed, uriFormOf, ROOT } from 'mycelium-uri'
import { latest } from 'mycelium-topic-folder'
import { MAIN, NODE, LINKS, LINK_TYPE, linkOf, mountedAt } from '../shortcut/index.js'

// uri: as a request's form holds it, its segments, the layer first in what
// they make together: ['main', "swarms/*[state='started']"], ['runtime/hooks'].
// mode: how the URI is read: 'physical', as its layer is stored (the
// reading when none is said); 'logical': a topic as its records, how it is
// stored hidden.
// The structure: what is at each position of the mrepo, by its type's URI
// (the avro layer's variants/<position>.json, { type }), and at a link's
// position where its data comes from (shortcuts/<position>.json,
// { mrepo }): an index, read once an execution, the structure a walk meets
// (base-docs-xpath, "Structure at a medium transition", "Shortcuts"). A
// position whose variant is a record subtype is a topic: its records
// selected by its storage's structure type; one whose variant is a link
// ends a URI's chunk there.
const STRUCTURE = { variants: 'type', shortcuts: 'mrepo' }
const indexes = new WeakMap()
// log: none: a read of the avro layer's register, the query that uses it
// logs its own
export function structureOf (exec) {
  if (!indexes.has(exec)) {
    indexes.set(exec, (async () => {
      const root = await exec.node('avro')
      const top = root ? (await exec.children(root)) ?? [] : []
      const index = {}
      for (const [folder, field] of Object.entries(STRUCTURE)) {
        const found = index[folder] = {}
        const walk = async (node, at) => {
          for (const [name, child] of (await exec.children(node)) ?? []) {
            if (child.type === 'blob') {
              if (!name.endsWith('.json')) continue
              // catch: not one: none at that position
              try { const v = JSON.parse((await exec.bytes(child)).toString()); if (typeof v?.[field] === 'string') found[[...at, name.slice(0, -5)].join('/')] = folder === 'variants' ? v.type : v } catch {}
            } else await walk(child, [...at, name])
          }
        }
        const there = top.find(([n]) => n === folder)?.[1]
        if (there) await walk(there, [])
      }
      return index
    })())
  }
  return indexes.get(exec)
}
// The variants alone: { <position>: <type> }.
// log: none (as structureOf)
export const variantsOf = async exec => (await structureOf(exec)).variants
const isRecords = type => typeof type === 'string' && type.endsWith('/record')
// A topic's storage by its type, fixed in code (the handler mapping:
// type-handlers): a stream's record in folders by its offset's digits, 5
// then 6; any other record in its folder itself; read in slices of 50 (a
// reading's batch, where it says another).
const storageOf = type => (type.endsWith('/stream/record') ? { type: 'offset-files', levels: [5, 6], batch: 50 } : { type: 'topic-folder', batch: 50 })
// query: a request's URI as its XPathRequest (mycelium-xpath), the one way
// an mrepo is queried: made from the URI, fulfilled as it is read (a node
// set, logical; its slices fetched by physical queries as the reading needs
// them, each in the request's log, batch, and in its history, timed here;
// each node at its logical address). How many a reader takes is its own.
// -> the XPathRequest: { layer, iterateNext(), take(n), all(), stopped(),
//    metadata(), history(), complete() }
//    iterateNext()  the next reference ({ at, kind, value | content() |
//                   node, variant?, shortcut? }), null at the end: a leaf's value
//                   carried; a file's contents loaded on content(), once;
//                   a node's and a folder's tree node
//    stopped()      where it stopped at a shortcut, so far
//    metadata()     its: the logical query, its physical translation
// log: query, when it is made (its URI, how it is read); its batches, through exec.step (batch)
// (ascending: a topic read from its earliest on; when not said, from its latest back)
// (batch: how many records a topic's physical query fetches, when not its
// type's: the request's batch flag, exec.xpath's)
// What a step of a query says of itself, as a line: its facts, each its
// name and its value (the engine gives them by name; a structure of their
// own for a query's log: later).
const said = d => (typeof d === 'string' ? d : `${Object.entries(d ?? {}).map(([k, v]) => `${k} ${typeof v === 'string' ? v : JSON.stringify(v)}`).join(', ')}.`)

export async function query (exec, uri, { mode = 'physical', ascending = false, batch } = {}) {
  const whole = joined(segmented(uri))
  if (whole === ROOT) throw new Error('not a node: . (the mrepo itself; a layer first: main)')
  const [layer, ...steps] = stepsOf(whole)
  if (!isName(layer)) throw new Error(`not a layer: ${layer} (in ${whole}: a name first, without a filter)`)
  return exec.step('query', () => `Query ${whole}, read ${mode === 'logical' ? 'logically' : 'as it is stored'}.`, async () => {
    const root = await exec.node(layer)
    if (!root) {
      // no such layer: a request with nothing in it, its history saying so
      const none = await XPathRequest.make({ query: steps.join('/'), mode, layer, ascending: false }, { next: () => null, took: () => null, run: () => ({ found: [], stopped: [] }) })
      none.layer = layer
      return none
    }
    // a folder's listing, asked once a query: its children, and what is
    // hidden in it (its document)
    const listings = new WeakMap()
    const listing = async node => {
      if (!listings.has(node)) {
        listings.set(node, (await exec.children(node)) ?? null)
      }
      return listings.get(node)
    }
    const hidden = async (node, name, at) => {
      const entry = (await listing(node))?.find(([n, child]) => n === name && child.type === 'blob')
      if (!entry) return undefined
      const bytes = await exec.bytes(entry[1])
      try { return JSON.parse(bytes.toString()) } catch (err) { throw new Error(`not a document: ${layer}${at === '/' ? '' : at}/${name}`, { cause: err }) }
    }
    // a link at a position: in main, below its root, where its variant
    // names a link exactly (a mandatory chunk end); where it leads, its
    // shortcut and its link in the index (its mount), read once a query
    const links = new Map()
    const linkAt = async ref => {
      if (layer !== MAIN || ref.path === '/' || ref.node.type !== 'tree') return null
      const at = unslashed(ref.path)
      const mount = `${MAIN}/${at}`
      const { variants, shortcuts } = await structureOf(exec)
      if (variants[mount] !== LINK_TYPE) return null
      if (!links.has(mount)) links.set(mount, latest(exec, LINKS).then(rec => linkOf(exec, at, shortcuts[mount], mountedAt(rec, mount))))
      return links.get(mount)
    }
    // a file's contents, read once a query: a filter that read it to choose
    // it and the reference that hands it out share the read
    const contents = new WeakMap()
    const contentOf = node => {
      if (!contents.has(node)) {
        contents.set(node, exec.bytes(node).then(bytes => {
          const text = bytes.toString()
          // catch: not JSON: the file's text is its value
          try { return JSON.parse(text) } catch { return text }
        }))
      }
      return contents.get(node)
    }
    const tree = {
      // (hidden: a name starting with a dot is no URI's: a node's document,
      // a layer's own config; by the name's rule, no name singled out)
      children: async node => (await listing(node))?.filter(([n]) => !n.startsWith('.')) ?? null,
      // a folder's document is its hidden file; a file's is the file: JSON,
      // or its text when it is not that
      document: async (node, ref) => (node.type !== 'blob' ? (await hidden(node, NODE, ref.path)) ?? null : contentOf(node)),
      stop: linkAt,
      // a document's key is a data name: in a URI it takes its URI form
      // (the URI documentation, base-docs-uri: publicKey is public-key), in a filter too
      name: uriFormOf,
      step: (event, data, fn) => exec.step(event, typeof data === 'function' ? r => said(data(r)) : said(data), fn)
    }
    // what the query answers: a node set (mycelium-xpath), logical: the
    // request, its storage's structure type; its data loaded a batch at a
    // time, each by a physical query (mycelium-xpath-physical gives its
    // text from the node set, the engine executes it on the tree as it is
    // stored), each seen in the request's log (batch). A layer's
    // structure type: a plain tree, read as it is: logical = physical.
    // Read logically, a topic: the layer itself or the first of the URI's
    // plain leading names whose variant names records (its type, the
    // storage's). Its node set is fixed by the
    // topic's latest offset now (one physical query, seen as a batch is),
    // and its batches come from that structure's generator.
    const logical = steps.join('/')
    const run = text => select(tree, root, text)
    // a physical query observed: its line made from its history entry, in the
    // request's log (batch); its time measured here, handed to the history
    const observe = (line, fn, measured) => exec.step('batch', r => `${said(line)} Returned ${r.found.length}.`, async () => {
      const began = Date.now() // time: a physical query's, measured for the XPathRequest's history
      const out = await fn()
      measured(Date.now() - began) // time: as above
      return out
    })
    let topic = null
    if (mode === 'logical') {
      const variants = await variantsOf(exec)
      let [node, at] = [root, []]
      // (a folder, whatever holds it: a tree, a layer's branches; walked on
      // by plain names through folders that are absent, so a topic whose
      // folder is not there yet, its variant laid, is a topic with no
      // record, not a plain tree)
      for (let i = 0; !node || node.type !== 'blob'; i++) {
        // a position whose variant names records: a topic, its storage by
        // its type (a stream's record, stream/record: in folders by its
        // offset's digits; any other: a flat topic, in its folder itself)
        const variant = variants[[layer, ...at].join('/')]
        if (isRecords(variant)) {
          topic = { ...storageOf(variant), ...(batch ? { batch } : {}), topic: at.join('/'), extension: 'json', variant }
          break
        }
        if (i >= steps.length || !isName(steps[i])) break
        node = node ? (await listing(node))?.find(([n]) => n === steps[i])?.[1] ?? null : null
        at = [...at, steps[i]]
      }
    }
    // a topic is fixed at its latest offset as it is made: that physical
    // query its history's first (fixes)
    const fix = topic && (async q => {
      if (topic.type === 'topic-folder') {
        const names = (await q(`${topic.topic}/*`, null)).found.map(f => f.path.slice(f.path.lastIndexOf('/') + 1)).filter(n => /^\d{13}\.json$/.test(n))
        return names.length ? Math.max(...names.map(n => Number(n.slice(0, 13)))) : null
      }
      const latest = [topic.topic, ...Array(topic.levels.length + 1).fill('*[last()]')].filter(Boolean).join('/')
      const there = (await q(latest, null)).found[0]
      return there ? Number(there.path.slice(there.path.lastIndexOf('/') + 1, -(topic.extension.length + 1))) : null
    })
    // a node found, as this mrepo's reference: where it is (its logical
    // address), what it is; a file's contents loaded when they are asked for
    const refOf = async f => {
      const at = unslashed(f.path)
      if (!('node' in f)) return { at, kind: 'value', value: f.value }
      if (f.node.type === 'blob') { const node = f.node; return { at, kind: 'file', content: () => contentOf(node) } }
      // its position's variant, the structure registered there (main's
      // only: structure is read for main, base-docs-hdlc, known-issues),
      // by its stored path, as the structure index keys it
      const variant = layer === MAIN && f.stored !== '/' ? (await variantsOf(exec))[`${MAIN}/${unslashed(f.stored)}`] : undefined
      // a folder is a node when it has a variant, or holds its document
      // (.node.json, until a node's data is records); a layer is one
      const node = f.stored === '/' || Boolean(variant) || Boolean((await listing(f.node))?.some(([n, child]) => n === NODE && child.type === 'blob'))
      const shortcut = await linkAt({ path: f.stored, node: f.node })
      return { at, kind: node ? 'node' : 'folder', node: f.node, ...(variant ? { variant } : {}), ...(shortcut ? { shortcut } : {}) }
    }
    const request = await XPathRequest.make({ query: logical, mode: topic ? 'logical' : 'physical', layer, ascending: Boolean(topic) && ascending }, {
      physical: topic ?? { type: 'tree' }, next, took, address: addressOf, run, observe, refOf,
      stopOf: stop => ({ at: unslashed(stop.path), rest: stop.rest, shortcut: stop.why })
    }, fix)
    request.layer = layer
    return request
  })
}
