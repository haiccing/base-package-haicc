# shortcut

Says where a node's sources are recorded and where a shortcut leads.

A shortcut is a position in `main` whose data originates elsewhere:
another mrepo, linked at that position. It is registered as structure in
the `avro` layer: the variant at the position naming `link`, the shortcut
beside it, `avro/shortcuts/main/<position>.json`, `{ mrepo }`, both
written in one commit by the runtime's internal handler
(`exec.runtime.link`). Only the mrepo that owns a shortcut knows it is
one.

## Signature

`linkOf(exec, position, shortcut, link)`: `position` as written at
`main` (`host`); `shortcut` the one registered there, `{ mrepo }`;
`link` its link in the index, at its mount point (`main/<position>`);
`exec` names this mrepo's folder (`exec.runtime.dir`). No read: its
caller read them (XPath's walk, by itself).

## Returns

Where a link leads, as a command is sent on to it:

```
{ at, mrepo, folder, dir }
```

- `mrepo`: the linked mrepo's unique URI, from its shortcut.
- `folder`: its folder, relative to this mrepo's, as its link says it
  (`../local/host`); `null` when it has no link here.
- `dir`: the same, absolute, when the context names this mrepo's folder.

## Design

- **A link ends a chunk** (`base-docs-xpath`, "Shortcuts"): XPath's walk
  stops where a position's variant names `link`; where it leads is read
  from the shortcut and from the links layer.
- **Where it leads is read from the links layer**, the mrepo's own, one
  topic, the index (`/links`, its value a `link-index`, `{ links }`,
  the runtime package's type): every link of the mrepo, each with its
  mount point (`mount`: `main/host`, `avro/registry/link`), one link a
  mount, and its data from there: everything this machine knows of the
  linked mrepo. None: not reachable from here.
- **Pure helpers on the index's record**, read by the caller as it
  reads (an action through `exec.xpath`, `latestOf`; XPath's walk by
  itself): `linksOf`, `mountedAt`; changed by an array of changes
  (`relinked`), each by its mount point's URI: a deploy adds its link,
  a teardown removes it; the new record returned, the caller writing it
  (`base-docs-package`, `mrepo/links`).
- **Own shortcuts only.** An mrepo knows its own. Those of a linked
  mrepo are not visible from here.

## Also exported

- `SHORTCUTS`: `/avro/shortcuts`, where they are registered.
- `MAIN`: `main`, the layer positions are in.
- `LINKS`: `/links`, the layer's topic, the index. `LINK_TYPE`,
  `LINK_INDEX_TYPE`: its types' URIs, the runtime package's `link` and
  `link-index`. `linksOf(rec)`: every link of a record of the index
  (none, or a tombstone: `[]`). `mountedAt(rec, mount)`: the link at a
  mount point, `null` when there is none. `relinked(rec, changes)`:
  the index changed, `[{ key: <mount>, value: <link> }]`, a value
  `null` removing it; the next record (`mycelium-topic-folder`'s
  `next`) returned for the caller to write. `NODE`: `.node.json`.
- `swarmOf(uri)`: the swarm of a unique URI, its first segment, `local`
  when it has none. `LOCAL`: `local`, the namespace of the mrepos in
  none.
- `namespaceOf(uri)`: the namespace of a unique URI, a path: all of it
  but its name (`swarm-1`, `haiccing/base-package-crud/howto/query`),
  `local` when it has none.
- `uriOf(parent, name)`: the unique URI of an mrepo linked at a name, in
  its parent's namespace.
