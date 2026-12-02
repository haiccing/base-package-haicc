# mrepo-base-xpath

XPath in an mrepo: a request's URI resolved to what it selects, and where it stops at a shortcut.

Internal functionality of the runtime, beside request and execute: nobody
requests it, it has no protocol. The `haicc` protocol's `goto` uses it to
tell where a command is executed, the `crud` protocol to tell which nodes
a URI selects, and the boot protocol to tell what is at a position it
deploys at. The query itself is `mycelium-xpath`'s: this
module hands it the mrepo as a tree.

## Links

- [internal](internal/)
- [test](test/)

## Shortcuts

A shortcut is a position in `main` whose data comes from another mrepo,
registered as structure in the `avro` layer: the variant there naming
`link`, and beside it the shortcut, by the mrepo's unique URI. Both are
written in one commit by the runtime's internal handler
(`exec.runtime.link`, at a deploy); a URI's chunk ends there.

```
/avro/variants/main/host.json     { "type": "haiccing/base-package-runtime/link" }
/avro/shortcuts/main/host.json    { "mrepo": "local/host" }
```

Where it leads on this machine is in the links layer, the mrepo's own,
one topic, the index: every link of the mrepo with its mount point, one
link a mount:

```
/links/<offset>.json  { ..., "value": { "links": [{ "mount": "main/host", "uri": "local/host", "at": "host", "folder": "../local/host", ... }, { "mount": "avro/registry/link", "uri": "local/avro-registry" }] } }
```

## Unique URIs

Every mrepo has a unique URI, a path, `<namespace>/<name>`, in its
runtime layer (the identity topic, `/runtime/identity`: its latest
record, `mrepo-base-request`'s `IDENTITY`). What the boot mrepo creates is
`local/<name>`: `local/host`; `local` is the namespace of what is in
none. A swarm's peer, deployed at `swarms/<swarm>/<name>`, is
`<swarm>/<name>`; a how-to's mrepo, below a `howtos` node, the path
below it (`haiccing/base-package-crud/howto/notes/boot`). A shortcut
names the mrepo it leads to by that URI.

## Tests

- `brittle-bare test/*.test.js` (Bare installed): URIs resolved on a context written for it.
