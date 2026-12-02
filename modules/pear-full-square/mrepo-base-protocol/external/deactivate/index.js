// deactivate: protocol/deactivate . <protocol>, an active protocol made inactive (README.md beside it).
import { pathOf } from 'mycelium-topic-folder'
import { updateOf } from 'mrepo-base-request'
import { ACTIVE, ACTIVE_TYPE, activeOf } from '../../internal/config.js'

export async function deactivate (exec, { args = [] }) {
  const [name] = args
  if (!name) throw new Error('missing argument: protocol')
  if (!(await activeOf(exec))[name]) throw new Error(`not active: ${name}`)
  const rec = await updateOf(exec, ACTIVE, ACTIVE_TYPE, 'protocols', [{ key: name, value: null }])
  exec.put(pathOf(ACTIVE, rec.offset), Buffer.from(JSON.stringify(rec) + '\n'))
  exec.log('verbose', 'deactivated', 'Taken out of the active protocols.')
  return `Deactivated ${name}: out of the active protocols.`
}
