// link: a link's structure at its position, the variant there naming link
// and its shortcut beside it, written into the mrepo's avro layer by the
// runtime, an internal handler (README.md beside it).
import { AUTHOR } from 'mrepo-base-request'
import { oneAtATime } from '../request-type/index.js'

// Where an mrepo registers what is at a position: avro/variants/<position>.json.
export const VARIANTS = '/avro/variants'
// Where a position's data comes from, at a link: avro/shortcuts/<position>.json.
export const SHORTCUTS = '/avro/shortcuts'
// The type a link's variant names.
export const LINK_TYPE = 'haiccing/base-package-runtime/link'

// link(ctx, position, mrepo) -> the shortcut written ({ mrepo }), or null
// when removed (mrepo null; none there: nothing done). The variant and the
// shortcut in one commit.
export async function link (ctx, position, mrepo) {
  if (typeof position !== 'string' || !position || position.split('/').some(p => !p || p === '.' || p === '..')) throw new Error(`not a position: ${position}`)
  const variant = `/variants/${position}.json`
  const shortcut = `/shortcuts/${position}.json`
  return oneAtATime(async () => {
    const c = await ctx.writer.change('avro')
    if (mrepo) {
      await c.put(variant, Buffer.from(JSON.stringify({ type: LINK_TYPE }, null, 2) + '\n'))
      await c.put(shortcut, Buffer.from(JSON.stringify({ mrepo }, null, 2) + '\n'))
    } else {
      let any = false
      for (const at of [variant, shortcut]) if (await ctx.repo.find(`/avro${at}`) !== null) { c.remove(at); any = true }
      if (!any) return null
    }
    await c.commit(mrepo ? `The link at ${position}: ${mrepo}` : `The link at ${position} removed`, { author: AUTHOR })
    return mrepo ? { mrepo } : null
  })
}
