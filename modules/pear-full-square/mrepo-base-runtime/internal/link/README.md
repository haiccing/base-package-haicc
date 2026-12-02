# link

A link's structure at its position, written into the mrepo's `avro` layer by the runtime: an internal handler.

The `avro` layer is closed to requests (`base-docs-package`, `mrepo`,
"The request realm is external facing"): what a request's action needs
there it asks of the runtime. A deploy that creates a link at its mount
point registers it there, in one commit: the variant naming the link's
type (`avro/variants/main/host.json`,
`{ "type": "haiccing/base-package-runtime/link" }`) and the shortcut
beside it (`avro/shortcuts/main/host.json`, `{ "mrepo": "local/host" }`),
where the position's data comes from; its teardown removes both.

## Signature

`link(ctx, position, mrepo)`: bound by the runtime as
`ctx.link(position, mrepo)`, read by an action as `exec.runtime.link`.
`position` as it is addressed (`main/host`); `mrepo` the unique URI of
the mrepo linked there, or null to remove the link's structure.

## Returns

The shortcut written, `{ mrepo }`; null when removed, or when nothing
was there to remove (nothing done).

## Errors

- A position that is none (empty, `.`, `..`): `not a position: <position>`.

## Also exported

- `VARIANTS`: `/avro/variants`.
- `SHORTCUTS`: `/avro/shortcuts`.

## Design

- **One commit, the variant and the shortcut together** (the human,
  2026-12-01: "Choose the option that best fits happy path execution"):
  written and removed together, so the two never disagree; XPath's walk
  ends a chunk where the variant names a link and reads where it leads
  from the shortcut (`base-docs-xpath`, "Shortcuts").
- **One at a time** with the types requested (`request-type`,
  `oneAtATime`), on the `avro` layer by the runtime's writer.
- **Not undone by a request's failure**: committed at once, outside the
  request; the action that wrote it removes it on its own undoing (the
  deploy's). A request's commits are checkpoints, not a transaction
  (`base-docs-hdlc`, `known-issues`).
