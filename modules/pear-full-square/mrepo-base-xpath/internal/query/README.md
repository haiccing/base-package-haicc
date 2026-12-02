# query

Resolves a request's URI to what it selects in this mrepo, each a reference, and says where it stopped at a shortcut.

The URI is a query: plain names, `*`, filters. It is read by
`mycelium-xpath`, which says what of XPath is built. This method hands
it the mrepo as a tree: what a node's document is, what is hidden, where
a shortcut is.

## The request

`query(exec, uri, { mode, ascending, batch })` is the one way an mrepo is
queried: it hands back the URI's `XPathRequest` (`mycelium-xpath`), made
from the URI, fulfilled as it is read (`base-docs-xpath`, "Single access
point"); an action reaches it through `exec.xpath`. There is no second
form that answers everything at once: who wants all of it reads it to its
end.

- `iterateNext()`: the next reference, `at` its logical address, `null`
  at the end: a leaf's `{ at, kind: 'value', value }`; a file's `{ at,
  kind: 'file', content() }`, its contents loaded on `content()`, once (a
  filter that read it shares that read); a node's and a folder's `{ at,
  kind, node, variant?, shortcut? }`; `take(n)`; `all()`, what is left.
- `history()`: its whole history, each physical query in it with how
  long it took (measured here, around the engine's run); `complete()`:
  its reading ended, its history returned.
- No such layer: a request with nothing in it.
- `stopped()`: where it stopped at a shortcut so far. `metadata()`: the
  request's, the logical query and its physical translation (a topic's:
  its structure type, its batch, its levels where it has them, and
  `variant`, the type that said it is a topic; nothing acts on it, said
  for who reads the metadata). `layer`.
- Its slices are fetched as the reading needs them, each in the
  request's log (`batch`); a reader that takes a few and stops costs
  the slices that took. The query itself is logged when its request is
  made (`query`: its URI, how it is read).
- `ascending`: a topic read from its earliest on, in the order its
  records arrived (an inbox after its pointer); when not said, from its
  latest back.
- `batch`: how many records a topic's physical query fetches, when not
  its type's (50): the request's flag (`--flags batch=<n>`,
  `mrepo-base-request`'s `flags/batch`), handed on by `exec.xpath`.

## The node set

A query answers a node set (`mycelium-xpath`): logical, the request and
its storage's structure type; its data loaded a batch at a time, each by
a physical query from `mycelium-xpath-physical`, executed on the tree as
it is stored and reported through the execution's step (`batch`: the
logical query, from where, the physical query, how many came). A
topic's structure type is its variant's (the avro layer's
`variants/<position>.json`, its type): a stream's record
(`<...>/stream/record`), `offset-files`, in folders by its offset's
digits, 5 then 6; any other record (`<...>/record`), `topic-folder`, in
its folder itself. No config says it. What is no topic: a plain tree
(`tree`), its one physical query the logical one. Read to
its end by who wants all of it; `metadata()` says the request as data.

`mode`: `physical` (when none is passed: what a command that
writes addresses) reads the
layer as it is stored. `logical` reads a topic as its records: the
layer itself, or the first of the URI's plain leading names whose
variant names records (its variant looked up at each position before
its folder is required: a topic whose folder is not there yet reads as
a topic with no record, not a plain tree; an absent layer, a request
with nothing in it); its node set fixed
by the topic's latest offset now (one physical query, logged as a batch
is, `fixes: true`), its batches from that structure's generator, the
latest first; each found at its address, `<topic>/*[@offset=<offset>]`
and what was asked after it. What is no topic reads the same either
way.

## Signature

`query(exec, uri, { mode, ascending, batch })`: `exec` reads the mrepo (`node`, `children`, `bytes`)
and measures (`step`); `uri` is its segments as a request's form holds
it, the layer first in what they make together: `["main",
"swarms/*[state='started']"]`, `["runtime/hooks"]`.

## Returns

The request (above). Iterated:

- each reference: what the URI selects, in the tree's order,
  `{ at, kind, ... }`. `at` is its position as written at the layer, `.`
  the layer itself. `kind` says what it is:
  - `node`: a folder with a variant at its position (its structure, in
    the `avro` layer: `main`'s, today), or holding its document
    (`.node.json`, until a node's data is records), or the layer; `node`
    is the tree's own. With `variant`, the type registered there, when
    it has one; with `shortcut` when it is a link.
  - `folder`: a folder with neither (one holding only `.keep`, the
    hidden file that keeps it in git, among them).
  - `file`: a file.
  - `value`: something inside a document; `value` is it.
- `stopped()`: where the URI runs through a shortcut, each
  `{ at, rest, shortcut }`: `rest` is what is left of the URI, a URI for
  the mrepo linked there; `shortcut` as `linkOf` gives it.

Nothing there, or no such layer: nothing to iterate.

## Errors

- The URI is not an array of segments, or a segment is not canonical.
- The URI is the mrepo itself (`.`), or its layer carries a filter.
- A document that does not parse; what `mycelium-xpath` refuses.

## Design

- **The tree.** A folder's children are what is not hidden in it: a name
  starting with a dot is no URI's. That is the one rule: a node's
  document (`.node.json`), the file that keeps a folder in git
  (`.keep`) and a layer's own config (`.layer.json`) are hidden by their
  names, none
  singled out. A folder's document is its
  `.node.json`; a file's is the file, JSON, or its text when it is not.
- **A data name in its URI form.** A document's key is written in a URI
  as the rules say, each capital as `-` and the letter in lowercase:
  `publicKey` is `public-key`, as a step, in a filter
  (`*[owner/public-key='k1']`) and in the position of a value found.
- **A link ends its chunk** (`base-docs-xpath`, "Shortcuts"): in
  `main`, a position whose variant names `link` exactly (the runtime
  package's type) is a link to elsewhere, in either reading: its
  children and its document are in the mrepo linked there. Where it
  leads, by its shortcut (`avro/shortcuts/main/<position>`, `{ mrepo }`)
  and its link in the index at its mount point (`main/<position>`).
- **The structure read once an execution**: the variants and the
  shortcuts, the `avro` layer's register, by XPath itself (no
  `XPathRequest`); a link's link in the index read once a query, by
  itself (`mycelium-topic-folder`'s `latest`). What changes the
  structure later in the same execution is not seen (`base-docs-hdlc`,
  `known-issues`).
- **Nothing read that is not asked.** What is found is references. A
  folder's listing is asked once a query.
- **Measured by the context**: the whole as `query`, each round of it as
  `segment` or `filter`, steps of the action that called.

## Also exported

- `NODE`: `.node.json`, the name a node's document is stored under.
