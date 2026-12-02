// The XPath log on an mrepo made for the test, its passes run by hand as the
// runtime runs them (its storage set by hand, and the checkpoint called
// here, as the runtime's pass calls it; the pass itself not run): an action reading through exec.xpath; its XPathRequests
// written as files into the xpath/log folder as its request ends, no commit;
// then the runtime's checkpoint of that folder (mrepo-base-request's
// checkpoint, XPATH_LOG): in the layer.
import test from 'brittle'
import fs, { mkdtempSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { tmpdir } from 'bare-os'
import { p2pgitBackend, writer, openRepo } from 'mycelium-git'
import { ensure, internal, post, request, layer, checkpoint, streamOf, AUTHOR, PENDING, EXECUTE, DONE } from 'mrepo-base-request'
import { execute, XPATH_LOG, XPATH_REQUEST } from 'mrepo-base-execute'

test('the XPath log: an action\'s XPathRequests written into the folder as its request ends, nothing committed; in the layer after a checkpoint', async (t) => {
  const work = mkdtempSync(join(tmpdir(), 'xpath-log-'))
  t.teardown(() => rmSync(work, { recursive: true, force: true }))
  const dir = join(work, 'mrepos', 'local', 'x')
  const backend = p2pgitBackend(join(dir, '.git'), { fs })
  await backend.init()
  const w = writer(backend)
  for (const b of ['main', 'protocols']) await w.createLayer(b, `Create ${b}`, { author: AUTHOR })
  const ctx = { work, dir, name: 'x', uri: 'local/x', backend, repo: openRepo(backend), writer: w, storage: 'filesystem' }
  for (const b of [PENDING, EXECUTE, DONE, XPATH_LOG]) await ensure(ctx, b)
  ctx.protocols = { note: { actions: { put: { uris: ['**'] }, ask: { uris: ['**'] } } } }
  const actions = {
    note: {
      put: async exec => { exec.put('main/a.txt', Buffer.from('a')); return 'Put.' },
      ask: async exec => { const found = await (await exec.xpath('main/*')).all(); return `Found ${found.length}.` }
    }
  }
  const run = async line => { const { name } = await internal(ctx, line); await post(ctx); await request(ctx); await execute(ctx, { actions }); await request(ctx); return { name, done: (await layer(ctx, DONE).read(name)).value } }
  await run('note/put .')
  const { name, done } = await run('note/ask .')
  t.is(done.returned.message, 'Found 1.', 'read through the runtime\'s XPath')
  const folder = streamOf(join(dir, XPATH_LOG))
  const written = folder.list()
  t.is(written.length, 1, 'its XPathRequest written into the folder as its request ended')
  const inLayer = async () => { try { return (await layer(ctx, XPATH_LOG).read(String(written[0]))) ? 1 : 0 } catch { return 0 } }
  t.is(await inLayer(), 0, 'nothing committed: a read stays a read')
  t.alike(await checkpoint(ctx, XPATH_LOG), written.map(String), 'the checkpoint: its record committed')
  t.is(await inLayer(), 1, 'in the layer')
  const rec = folder.read(written[0])
  t.alike([rec.headers.valueType, rec.value.request.offset, rec.value.command, rec.value.ended], [XPATH_REQUEST, name, 'note/ask .', 'read'], 'its record: its type, the request that made it, its command, read to its end')
})
