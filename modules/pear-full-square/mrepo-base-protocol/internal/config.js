// The active protocols: one topic, the protocols layer's (/protocols), its
// value the document of the active protocols by name, an active-protocols
// ({ protocols: { <name>: protocol-config } }, base-package-protocol's
// type), changed by an action (mrepo-base-request's updateOf). Read by what
// asks whether one is active (haicc/goto's dispatch); nothing gates on it
// for now. Action code: read through exec.xpath (latestOf; base-docs-xpath,
// "XPath everywhere, logically").
import { latestOf } from 'mrepo-base-request'

export const ACTIVE = '/protocols'
export const ACTIVE_TYPE = 'haiccing/base-package-protocol/active-protocols'
// The active protocols by name, the latest record's (none, or a tombstone: {}).
// log: none (exec.xpath keeps its request in the XPath log)
export const activeOf = async exec => (await latestOf(exec, ACTIVE))?.value?.protocols ?? {}
