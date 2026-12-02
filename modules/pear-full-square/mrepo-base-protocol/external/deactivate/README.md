# deactivate

Makes an active protocol inactive again: out of the active protocols.

The protocol stays loaded: the mrepo's own requests still reach it, and it
can be activated again.

## Signature

`deactivate(exec, { args })`: requested as `protocol/deactivate . <protocol>`.

## Arguments

1. The protocol's name. Required.

## Returns

What it did, said: `Deactivated <protocol>: out of the active
protocols.`

## Errors

- No name: `missing argument: protocol`.
- The protocol is not active: `not active: <name>`.

## Design

Taken out of the active protocols' document by `updateOf` (its value
null; the latest read through `exec.xpath`), the new record written. Run from a hook on the service's
`stop`, to close what `start` opened.
