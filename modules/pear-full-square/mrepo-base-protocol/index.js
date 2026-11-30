// mrepo-base-protocol: its documented methods, a directory each (README.md beside each).
//   external/   the protocol protocol's actions: activate, deactivate
//   internal/   config.js: the active protocols, one topic (ACTIVE,
//               ACTIVE_TYPE, activeOf)
export { activate } from './external/activate/index.js'
export { deactivate } from './external/deactivate/index.js'
export { ACTIVE, ACTIVE_TYPE, activeOf } from './internal/config.js'
