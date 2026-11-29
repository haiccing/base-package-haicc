# request-type

A type the mrepo needs and does not hold, requested of the schema registry through its link, kept in its `avro` layer.

A wait in the function call (`base-docs-vision`, "Mycelium", "Type
system"): the request that needs the type never sees it; the mrepo
waits meanwhile (a job's request waits in the job). The request for the
type is a request like any other, in the registry's request log.

## Signature

`requestTypes(ctx, uris, { timeout })`: the types a value written needs
(`mrepo-base-request`'s `needed`); `timeout` in seconds,
`TYPE_TIMEOUT` (10) by default. Bound by the runtime as
`ctx.requestTypes(uris)`, called by the execution where a value is
written (`mrepo-base-execute`).

## Returns

The URIs requested: each not held whole (resolvable, the types it names
included), with the types it names; none when all are held or none is
asked for. Then `ctx.types` is read again: the pass and a job convert by
it from then on.

## Errors

Each `type not held: <uri>`, then why:

- `(no link to the schema registry here)`: no `avro/registry/link.json`
  (the registry itself; a package whose setup carries none): at once.
- `(the schema registry is not reachable: no work folder)`, `(... no
  inbox at <folder>)` (no `<folder>/haicc/inbox`): at once, nothing dropped (a drop makes the inbox
  folder, and the registry's deploy would then be refused).
- `(the schema registry did not complete the request in <n> s)`.
- `(<the registry's message>)`: it failed there (`unknown type: ...`).
- `type not held: <B>, named in <A>`: a type it names cannot be had;
  the whole fails, nothing written.

## Also exported

- `TYPE_TIMEOUT`: 10, in seconds.
- `LINK`: `/avro/registry/link.json`.

## Design

- **Asked by a request, never by folder access**: `avro-registry/get`,
  a filled request (`uri: ['main', <uri>]`; a URI's characters never a
  command's words), from this mrepo to the link's, its reply
  `/<mrepo>/avro`, dropped into the registry's inbox, its completion
  waited for (`completed`); the schema its attachment, a text, read by
  `opened`.
- **Where the registry is**: `<work>/mrepos/<link's uri>`, mrepos side by
  side by their unique URIs.
- **The closure first, one commit**: what a type names is requested
  before anything is written, all of it then committed at once, so no
  type is ever held without what it names, across a restart too.
- **Committed as requested**, for now (the checkpoint rules later:
  `base-docs-package`, `mrepo/avro/`).
- **One at a time**: the pass and a job never write the `avro` layer at
  once; a URI asked twice at once is requested once.
- **Not here yet**: reading a value of a type not held (a value's
  getter cannot wait; no action reads one today).
