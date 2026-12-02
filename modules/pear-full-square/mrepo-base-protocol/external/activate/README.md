# activate

Makes a loaded protocol active: recorded in the active protocols.

Nothing is active by default. A protocol is loaded by the runtime at boot
when its package is linked. Activating one that is active already
records it again, a repeat appended. Nothing gates on activation for
now: every protocol loaded can be requested.

## Signature

`activate(exec, { args })`: requested as `protocol/activate . <protocol>`.

## Arguments

1. The protocol's name. Required.

## Returns

What it did, said: `Activated <protocol>: recorded in the active
protocols.`

## Errors

- No name: `missing argument: protocol`.
- The protocol is not loaded: `no protocol: <name>`, with those that are.

## Design

- **The active protocols, one topic** (`/protocols`): its value the
  document of the active protocols by name, each its config as the
  runtime loaded it (a `protocol-config`); the protocol added by
  `updateOf` (the latest read through `exec.xpath`), the new record
  written.
- **Run from hooks**: at boot, to open what an mrepo always offers; on the
  service's `start`, to open what sits behind its door.
