// The active protocols: one topic, the protocols layer's (/protocols), its
// value the document of the active protocols by name, an active-protocols
// ({ protocols: { <name>: protocol-config } }, base-package-protocol's
// type), changed by the update helper (mycelium-topic-folder). Read by what
// asks whether one is active (haicc/goto's dispatch); nothing gates on it
// for now.
import { latest } from 'mycelium-topic-folder'

export const ACTIVE = '/protocols'
export const ACTIVE_TYPE = 'haiccing/base-package-protocol/active-protocols'
// The active protocols by name, the latest record's (none, or a tombstone: {}).
// log: none (reads only)
export const activeOf = async reader => (await latest(reader, ACTIVE))?.value?.protocols ?? {}
