# goto

Selects positions by a URI: the command that follows run at each, or sent on at a shortcut; alone, the positions.

`haicc` alone is `haicc/goto`: the protocol's default action. The command
that follows is the action's arguments, its parts as typed. It can be a
`haicc` itself, so commands concatenate, each URI local to the mrepo it
is in.

## The URI

It names one position in `main`, or selects several: it is a query
(`mycelium-xpath` says what of XPath is built), read through
`exec.xpath`, logically. At a command line a query is quoted, its stars and
brackets being the shell's too:

```
haicc swarms/swarm-1 crud/read .
haicc "swarms/*[state='started']" service/start
```

## Signature

`goto(exec, { uri, args })`: requested as `haicc <URI> <command>`.

## Arguments

The command that follows, its parts: `<protocol>/<action> <URI>
<argument>...`. None: the positions selected are the answer
("Selection first", below).

## Returns

- A URI that names one position: what the command says: executed here,
  its own answer (its message, its attachments); sent on, what the mrepo
  it was sent to returned.
- A URI that selects (a `*` or a filter in it): `Run at <n> positions.`,
  then what the command said at each, in order, each under its position
  (`== swarms/swarm-1`); their attachments together. Nothing selected:
  said, `No position selected by <URI>: nothing run.`, not an error.
- No command: the positions the URI selects, one a
  line, their addresses as a command that followed would take them;
  nothing read. Nothing selected: `No position selected by <URI>.`, not
  an error. A link's own position is a position here, listed as any
  other, among others too: nothing crosses a link with no command and
  no rest. Where the URI runs on through a link (a rest left), sent on
  as `haicc <rest>`, what the mrepo it was sent to returned (the human,
  2026-12-02: "agreed"). The `haicc` command line still asks for a
  command after a URI (`haicc-base-app`): alone, `goto` is reached by a
  request, not yet from the command line.

## Errors

- The URI is not in `main`.
- A position named that is not there: `no node there`; in an mrepo
  that dispatches, also `no peer of the swarm by that unique URI`. One
  that is no position: a file, a value inside a document.
- A URI that reaches a shortcut among other positions, or several: `not
  yet`. A command goes on from one shortcut at a time, until
  the query has its union (not built).
- Those of the command itself. One position failing fails the request.

## Design

- **Selection first** (the human, 2026-12-01: "it is a valid end command: it selects, that is what it feeds into the next command. On its own, it just returns it"; "haicc/goto does not read the data, it just returns positions - the same as you would pass on to the next command"): `goto` selects, through `exec.xpath`, read
  logically as every action reads (`base-docs-xpath`, "XPath everywhere,
  logically"); what it selects is what a command that follows is given,
  and with none it is the answer: positions, nothing read. Its
  `XPathRequest` in the XPath log, as every action's.
- **A command acts at nodes, for now** (the human, 2026-12-01: "if
  this causes issues then we can constrain it for the moment"): a
  selected position that is a property pointer (a record, a value in a
  document, a file) is refused where the URI names it, and skipped where
  it selects; a command given a property pointer as its target is not
  built.
- **A peer of the swarm, by its unique URI**: a URI that is no position
  here and has a swarm and a name (`swarm-1/peer-2`) is handed to
  `dispatch/send`, where the mrepo has the `dispatch` protocol active
  (in the active protocols' latest record, `mrepo-base-protocol`'s
  `activeOf`, read through `exec.xpath`): a swarm's peer. It is routed to that peer directly, resolved by the
  peer's `rns`; what follows the unique URI goes on with the command.

- **At a shortcut** the command is sent on: the hop takes its own
  `haicc <URI>` off. Where the URI runs on through the shortcut, what is
  left of it goes in front of the command, a `haicc` there: from one
  local root to the next. A filter on the shortcut itself goes with it:
  its document is in the mrepo it leads to. This request waits for the
  response.
- **At an ordinary node** the command is executed here, in the context of
  the position: forward visibility only, nothing above it is reachable.
  The command that follows stands at the position: its URI is read
  behind the position, as its prefix. A position is a folder in `main`
  (`.`: main itself), for the mrepo's own commands as for anyone's.
- **A command is a map over the positions**: the same command at each,
  one after the other, in this one request.
