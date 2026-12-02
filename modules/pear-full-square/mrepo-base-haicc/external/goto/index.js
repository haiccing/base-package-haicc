// goto: haicc <URI> <command>, the positions the URI selects: the command
// that follows executed at each node position, or sent on where it reaches
// a shortcut; with no command, the positions themselves (README.md beside
// it).
import { segmented, joined, selects, positionOf, ROOT } from 'mycelium-uri'
import { MAIN } from 'mrepo-base-xpath'
import { activeOf } from 'mrepo-base-protocol'

export async function goto (exec, { uri, args = [] }) {
  const whole = joined(segmented(uri))
  const command = args.join(' ')
  if (whole !== MAIN && !whole.startsWith(`${MAIN}/`)) throw new Error(`not a position in main: ${whole} (main, main/<position>)`)
  // the selection, read through exec.xpath, logically, as every action reads
  const result = await exec.xpath(uri)
  const found = await result.all()
  const stopped = result.stopped()
  // no command: the positions selected are the answer, nothing read; a
  // link's own position one of them; on through a link only with a rest
  if (!args.length && !stopped.length) {
    const written = whole.slice(MAIN.length + 1) || ROOT
    return found.length ? found.map(f => f.at).join('\n') : `No position selected by ${written}.`
  }
  // where the command goes: the positions selected, and where the query
  // stopped at a shortcut with some of it left
  const none = found.find(f => f.kind === 'value' || f.kind === 'file')
  if (none && !selects(whole)) throw new Error(`haicc ${none.at}: not a position (a node; a ${none.kind === 'file' ? 'file' : 'value inside a document'} is none)`)
  const here = found.filter(f => f.kind === 'node' || f.kind === 'folder')
  const links = [...(args.length ? here.filter(f => f.shortcut).map(f => ({ ...f, rest: null })) : []), ...stopped]
  if (links.length) {
    // the usage restriction: on from one shortcut at a time (a known issue,
    // resolved with the union)
    if (here.length + stopped.length > 1) throw new Error(`haicc ${whole.slice(MAIN.length + 1)}: not yet: it reaches a shortcut (${links.map(l => l.at).join(', ')}) among ${here.length + stopped.length} positions; a command goes on from one shortcut at a time (haicc ${links[0].at} ...)`)
    // the data originates elsewhere: the command goes there, with what is
    // left of the URI in front of it, a goto there
    const [to] = links
    const sent = to.rest ? ['haicc', to.rest, ...args] : args
    exec.log('verbose', 'sent on', `Sent on at ${to.at}, to ${to.shortcut.mrepo}: ${sent.join(' ')}`)
    return exec.forward(to.shortcut, sent)
  }
  // ordinary nodes: executed here, in the context of each position: the
  // command that follows stands there, its URI read behind the position
  const run = at => { exec.log('verbose', 'executed here', `Executed here, at ${at}: ${command}`); return exec.run(args, { at: positionOf([MAIN, at]) }) }
  // a URI that names one position: there, or an error; what the command gave
  if (!selects(whole)) {
    if (!here.length) {
      const written = whole.slice(MAIN.length + 1) || ROOT
      // No position here by that URI. A peer of this mrepo's swarm by its
      // unique URI (<swarm>/<peer>): dispatch's, where this mrepo has it
      // active (the active protocols' latest record): routed there
      // (dispatch/send), not through a shortcut.
      if (written.includes('/') && (await activeOf(exec)).dispatch) {
        exec.log('verbose', 'dispatched', `Dispatched to ${written}: ${command}`)
        // catch: no such peer in the swarm either: said as one error, the cause kept; anything else thrown on
        try { return await exec.run(['dispatch/send', written, ...args]) } catch (err) {
          if (!/^no peer of the swarm by that unique URI/.test(err.message)) throw err
          throw new Error(`haicc ${written}: no node there, and no peer of the swarm by that unique URI`, { cause: err })
        }
      }
      throw new Error(`haicc ${written}: no node there`)
    }
    return run(here[0].at)
  }
  // one that selects: the command at each, in order; what each said, each
  // under its position; their attachments together
  const out = []
  for (const f of here) out.push({ at: f.at, ...(await run(f.at)) })
  if (!out.length) return `No position selected by ${whole.slice(MAIN.length + 1) || ROOT}: nothing run.`
  return { message: [`Run at ${out.length} ${out.length === 1 ? 'position' : 'positions'}.`, ...out.map(o => `== ${o.at}\n${o.message}`)].join('\n\n'), attachments: out.flatMap(o => o.attachments) }
}
