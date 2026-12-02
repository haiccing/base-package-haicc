// shortcut: a node whose data originates elsewhere, another mrepo linked at
// its position: where its sources are recorded, and where it leads
// (README.md beside it).
import { join } from 'bare-path'
import { next } from 'mycelium-topic-folder'

// The layer positions are in: where the outside stands.
export const MAIN = 'main'

// A link's position in main, registered as structure in the avro layer
// (base-docs-xpath, "Shortcuts"): the variant there naming link, the
// shortcut beside it, avro/shortcuts/main/<position>.json, { mrepo }: the
// unique URI of the mrepo its data comes from. Both written in one commit
// by the runtime's internal handler (exec.runtime.link), read by XPath's
// walk (a URI's chunk ends at a link).
export const SHORTCUTS = '/avro/shortcuts'
export const LINK_TYPE = 'haiccing/base-package-runtime/link'

// A node is a folder holding its document under this name: hidden (no URI
// has a name starting with a dot), and what keeps the folder in git.
export const NODE = '.node.json'

// The links: a layer of every mrepo, for its own use, one topic, the index
// (/links): each record's value a link-index, { links: [...] }, every link
// of the mrepo, each a link with its mount point (mount: main/host,
// avro/registry/link), one link a mount, and its data from there: which
// mrepo (uri), the position in main that links to it (at), where it is
// (folder: relative to this mrepo's own folder), how it came about, the
// package it came from, what runs it. Laid by the package that defines the
// mrepo (its setup's links); a deploy adds its link, a teardown removes it.
// Pure: each given the index's latest record, read by its caller as the
// caller reads (an action through exec.xpath, latestOf; XPath's walk by
// itself).
export const LINKS = '/links'
export const LINK_INDEX_TYPE = 'haiccing/base-package-runtime/link-index'
// Every link of the mrepo in a record of the index (none, or a tombstone: []).
export const linksOf = rec => rec?.value?.links ?? []
// The link at a mount point: null when there is none.
export const mountedAt = (rec, mount) => linksOf(rec).find(l => l.mount === mount) ?? null
// The index changed by an array of changes, each by its mount point's URI,
// { key: <mount>, value: <link> }, a value null removing it: each link at
// its mount replaced, added or removed; -> the next record (next), for the
// caller to write (pathOf(LINKS, offset)).
export function relinked (rec, changes) {
  let all = linksOf(rec)
  for (const { key, value } of changes) {
    all = all.filter(l => l.mount !== key)
    if (value) all.push({ ...value, mount: key })
  }
  return next(LINKS, LINK_INDEX_TYPE, { links: all })
}

// The swarm of a unique URI: its first part; local when it has none (the
// mrepos in no swarm: the boot mrepo, a host).
export const LOCAL = 'local'
export const swarmOf = uri => (typeof uri === 'string' && uri.includes('/') ? uri.split('/')[0] : LOCAL)

// The namespace of a unique URI: all of it but its name, a path (a swarm,
// a how-to's org/package/howto/name); local when it has none.
export const namespaceOf = uri => (typeof uri === 'string' && uri.includes('/') ? uri.slice(0, uri.lastIndexOf('/')) : LOCAL)

// The unique URI of an mrepo linked at a name, by the mrepo that links it:
// in the same namespace.
export const uriOf = (parent, name) => `${namespaceOf(parent)}/${name}`

// Where a link at a position leads, as a command is sent on to it: the
// mrepo its shortcut names, and where it is on this machine from its link
// in the index: the linked mrepo's folder, relative to this mrepo's and
// absolute (when the context names this mrepo's folder); none when it has
// no link here: not reachable from here.
// log: none (no read: its caller read the shortcut and the link)
export function linkOf (exec, position, shortcut, link) {
  const dir = exec.runtime?.dir ?? exec.dir ?? null
  const folder = link?.folder ?? null
  return { at: position, mrepo: shortcut?.mrepo ?? null, folder, dir: dir && folder ? join(dir, folder) : null }
}
