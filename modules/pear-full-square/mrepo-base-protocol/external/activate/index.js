// activate: protocol/activate . <protocol>, a loaded protocol made active (README.md beside it).
import { pathOf } from 'mycelium-topic-folder'
import { updateOf } from 'mrepo-base-request'
import { ACTIVE, ACTIVE_TYPE } from '../../internal/config.js'

export async function activate (exec, { args = [] }) {
  const [name] = args
  if (!name) throw new Error('missing argument: protocol')
  const loaded = exec.runtime.protocols ?? {}
  if (!loaded[name]) throw new Error(`no protocol: ${name} (${Object.keys(loaded).sort().join(', ')})`)
  const rec = await updateOf(exec, ACTIVE, ACTIVE_TYPE, 'protocols', [{ key: name, value: loaded[name] }])
  exec.put(pathOf(ACTIVE, rec.offset), Buffer.from(JSON.stringify(rec) + '\n'))
  const n = Object.keys(loaded[name].actions ?? {}).length
  exec.log('verbose', 'activated', `Its config recorded in the active protocols: ${n} ${n === 1 ? 'action' : 'actions'}.`)
  return `Activated ${name}: recorded in the active protocols.`
}
