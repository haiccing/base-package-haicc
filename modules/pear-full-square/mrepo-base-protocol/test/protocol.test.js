// The actions on a context written here: its files by URI, the protocols
// its runtime loaded; what is put read back as if committed.
import test from 'brittle'
import { activate, deactivate, activeOf, ACTIVE, ACTIVE_TYPE } from '../index.js'

function context (protocols) {
  const files = {}
  const exec = {
    runtime: { protocols },
    // a URI read logically, as exec.xpath answers (its XPathRequest): a
    // topic's records from the latest back, each its contents on content()
    xpath: async uri => {
      const topic = `/${uri.slice(0, -2)}`
      const names = Object.keys(files).filter(p => p.startsWith(`${topic}/`) && /^\d{13}\.json$/.test(p.slice(topic.length + 1))).sort().reverse()
      return { metadata: () => ({ logical: { mode: 'logical' } }), take: async n => names.slice(0, n).map(p => ({ at: p, kind: 'file', content: async () => JSON.parse(files[p].toString()) })) }
    },
    // a topic's records, as an execution selects and reads them
    select: async u => Object.keys(files).filter(p => p.startsWith(u.slice(0, -1)) && !p.slice(u.length - 1).includes('/')).map(p => [p]),
    read: async uri => { if (!(uri in files)) throw new Error('none'); return files[uri] },
    log: function (level, event, line) { if (typeof line !== 'string') throw new Error('not a log entry: a line'); (this.entries ??= []).push({ level, event, line }) },
    put: (uri, bytes) => { files[uri] = Buffer.from(bytes) }
  }
  return { exec, files }
}
const HELP = { package: 'org/help', actions: { get: { uris: ['**'] } } }
const records = files => Object.keys(files).filter(p => p.startsWith(`${ACTIVE}/`)).sort().map(p => JSON.parse(files[p].toString()))

test('activate: the active protocols, one topic: a record a change, its value the document of the active protocols by name; one not loaded, no name', async (t) => {
  const { exec, files } = context({ help: HELP, boot: { actions: {} } })
  t.is(await activate(exec, { uri: ['.'], args: ['help'] }), 'Activated help: recorded in the active protocols.')
  const [first] = records(files)
  t.alike([first.topic, first.headers.valueType, first.value], [ACTIVE, ACTIVE_TYPE, { protocols: { help: HELP } }], 'its config, as the runtime loaded it, in the document by name')
  await activate(exec, { uri: ['.'], args: ['boot'] })
  t.alike(await activeOf(exec), { help: HELP, boot: { actions: {} } }, 'another: the latest record, both')
  await activate(exec, { uri: ['.'], args: ['help'] })
  t.is(records(files).length, 3, 'active already: a record again, a repeat appended')
  await t.exception(activate(exec, { uri: ['.'], args: ['rest'] }), /no protocol: rest \(boot, help\)/)
  await t.exception(activate(exec, { uri: ['.'] }), /missing argument: protocol/)
})

test('deactivate: out of the document, a record; one not active, no name', async (t) => {
  const { exec } = context({ help: HELP })
  await activate(exec, { uri: ['.'], args: ['help'] })
  t.is(await deactivate(exec, { uri: ['.'], args: ['help'] }), 'Deactivated help: out of the active protocols.')
  t.alike(await activeOf(exec), {}, 'out of the latest')
  await t.exception(deactivate(exec, { uri: ['.'], args: ['help'] }), /not active: help/)
  await t.exception(deactivate(exec, { uri: ['.'] }), /missing argument: protocol/)
})

test('where the active protocols are: the protocols layer, one topic; none: {}', async (t) => {
  t.alike([ACTIVE, ACTIVE_TYPE], ['/protocols', 'haiccing/base-package-protocol/active-protocols'])
  t.alike(await activeOf(context({}).exec), {}, 'no record: none active')
})
