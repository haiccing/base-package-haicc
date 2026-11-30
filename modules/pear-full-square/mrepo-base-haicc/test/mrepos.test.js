// haicc/mrepos on a registry written for it: mrepos built under a work
// folder's mrepos/, their lists and their links, read only.
import test from 'brittle'
import fs, { mkdtempSync, mkdirSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { tmpdir } from 'bare-os'
import { p2pgitBackend, writer } from 'mycelium-git'
import { identityRecord } from 'mrepo-base-request'
import { mrepos } from '../index.js'

// An mrepo at <work>/mrepos/<folder>: its identity, its packages
// manifest (the package that defines it), its links' index (the registry
// link among them); each layer a branch, as a build makes them.
async function mrepo (work, folder, pkg, links = []) {
  const gitdir = join(work, 'mrepos', ...folder.split('/'), '.git')
  mkdirSync(gitdir, { recursive: true })
  const backend = p2pgitBackend(gitdir, { fs })
  await backend.init()
  const w = writer(backend)
  const at = { author: { name: 'test', email: 'test@localhost' }, time: Date.now() }
  const layers = {
    runtime: { [`/identity/${1762732800000}.json`]: identityRecord(folder === 'boot' ? 'local/boot' : folder, 1762732800000) },
    packages: { '/manifest/1762732800000.json': { topic: '/packages/manifest', key: null, offset: 1762732800000, headers: { valueType: 'haiccing/base-package-boot/package-manifest' }, value: { packages: [{ name: pkg, sha256: 'x', id: null, entries: [], addons: [] }], sources: [], store: null } } },
    links: { '/1762732800000.json': { topic: '/links', key: null, offset: 1762732800000, headers: { valueType: 'haiccing/base-package-runtime/link-index' }, value: { links: [{ mount: 'avro/registry/link', uri: 'local/avro-registry' }, ...links.map((l, i) => ({ mount: `main/${l.at}`, key: `k${i}`, uri: l.uri, at: l.at, how: 'deployed' }))] } } }
  }
  for (const [l, files] of Object.entries(layers)) {
    await w.createLayer(l, `Create ${l}`, at)
    const c = await w.change(l)
    for (const [p, v] of Object.entries(files)) await c.put(p, Buffer.from(JSON.stringify(v)))
    await c.commit(`Built ${l}`, at)
  }
}
const exec = (work, uri) => ({ runtime: { work, uri }, log () {}, step: async (event, data, fn) => fn() })

test('haicc/mrepos: the registry\'s mrepos, each its unique URI, its position from the mrepo asked through the links, its package, running or not; selected by an xpath', async (t) => {
  const work = mkdtempSync(join(tmpdir(), 'mrepos-'))
  try {
    await mrepo(work, 'boot', 'haiccing/base-component-boot', [{ uri: 'local/workbench', at: 'workbench' }])
    await mrepo(work, 'local/workbench', 'haiccing/base-solution-workbench', [{ uri: 'local/docs', at: 'docs' }, { uri: 'swarm-1/peer-1', at: 'swarms/swarm-1/peer-1' }])
    await mrepo(work, 'local/docs', 'haiccing/base-component-docs')
    await mrepo(work, 'swarm-1/peer-1', 'haiccing/base-component-peer')
    await mrepo(work, 'local/stray', 'haiccing/base-package-runtime')
    const all = await mrepos(exec(work, 'local/boot'), { uri: ['main', '.'] })
    t.alike(all.split('\n'), [
      '5 mrepos in the install\'s registry.',
      'local/boot at ., from haiccing/base-component-boot, not running.',
      'local/docs at workbench/docs, from haiccing/base-component-docs, not running.',
      'local/stray, not reached from here, from haiccing/base-package-runtime, not running.',
      'local/workbench at workbench, from haiccing/base-solution-workbench, not running.',
      'swarm-1/peer-1 at workbench/swarms/swarm-1/peer-1, from haiccing/base-component-peer, not running.'
    ], 'every mrepo in the registry, a line each, its unique URI first (the boot mrepo\'s its identity\'s, its folder mrepos/boot); its position through the links, forward only, the mrepo asked itself .; one linked nowhere: said; none running')
    const asker = exec(work, 'local/boot')
    const lines = async (e, uri) => (await mrepos(e, { uri })).split('\n').slice(1)
    t.alike(await lines(asker, ['main', 'local/docs']), ['local/docs at workbench/docs, from haiccing/base-component-docs, not running.'], 'one by its unique URI: where it is, from here')
    t.alike((await lines(asker, ['main', 'local/*'])).map(l => l.split(/[ ,]/)[0]), ['local/boot', 'local/docs', 'local/stray', 'local/workbench'], 'a namespace\'s')
    t.alike((await lines(asker, ['main', "*/*[package='haiccing/base-component-docs']"])).map(l => l.split(' ')[0]), ['local/docs'], 'filtered on its record')
    t.ok((await lines(exec(work, 'local/workbench'), ['main', 'local/docs']))[0].startsWith('local/docs at docs,'), 'from another mrepo: its own links')
    t.ok((await lines(exec(work, 'local/docs'), ['main', 'local/workbench']))[0].startsWith('local/workbench, not reached from here,'), 'not forward of the mrepo asked: said')
    t.is(await mrepos(asker, { uri: ['main', 'local/none'] }), 'None of the install\'s 5 mrepos selected by local/none.', 'nothing selected: said')
    await t.exception(mrepos({ runtime: {}, log () {}, step: async (e, d, fn) => fn() }, { uri: ['.'] }), /no work folder/, 'no work folder: said')
  } finally { rmSync(work, { recursive: true, force: true }) }
})
