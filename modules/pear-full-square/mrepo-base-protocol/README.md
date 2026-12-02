# mrepo-base-protocol

The mrepo protocol protocol: activating and deactivating the protocols an mrepo offers to the outside.

The active protocols are one topic, the `protocols` layer's
(`/protocols`): its value an `active-protocols` (`{ protocols: {
<name>: protocol-config } }`), changed by an action
(`mrepo-base-request`'s `updateOf`: its latest read through
`exec.xpath`, logically), a record a change, written by its path. These two
actions add and remove a protocol there, called by the hooks. Nothing
gates on activation for now (`base-docs-package`, `mrepo/protocols`,
"Gate"); the record is read by what asks whether one is active
(`activeOf`: `haicc/goto`'s dispatch). Offered by
`haiccing/base-package-protocol`.

## Links

- [external](external/)
- [test](test/)

## Examples

```
["protocol/activate", ".", "help"]       a boot hook: always open
["protocol/activate", ".", "boot"]       a start hook: behind the door
["protocol/deactivate", ".", "boot"]     a stop hook
```

## Tests

- `brittle-bare test/*.test.js` (Bare installed): the actions on a context written for it.
