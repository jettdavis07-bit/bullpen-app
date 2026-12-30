/** The keyboard: the missions, the quick keys, and every key there is. */
import { useMemo, useState } from 'preact/hooks';
import { done } from '~/core/app';
import { many } from '~/core/fmt';
import { go } from '~/core/router';
import { commands } from '~/sheet/ui/commands';
import { onMac } from '~/sheet/ui/keys';
import { KeyList } from '~/sheet/ui/windows';
import { Button, LinkButton } from '~/ui/controls';
import { useSource, useTitle, useTouch } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { now } from '~/core/time';
import { keysIn } from './board';
import { Board, Caps } from './Caps';
import { chapters, missions, type Mission } from './missions';
import { FRESH, knows, QUICK, ROUND } from './quick';
import { bestOf, cards, counted, met, nextMission } from './state';
import { keysOf, par, shortest, tapsIn, withKeys } from './ways';

export function Keys() {
  useTitle('The keyboard');
  useSource(done); useSource(cards);
  const mac = useMemo(onMac, []), touch = useTouch(), next = nextMission(), built = missions.filter((m) => bestOf(m.id) !== undefined).length, count = counted(), [chosen, pick] = useState<string | null>(null);
  const known = useMemo(() => { const at = now(), learned = met(); return new Set(QUICK.filter((id) => learned.has(id) || knows(cards.one(id), at)).flatMap((id) => tapsIn(shortest(id, mac)).flatMap(keysIn))); }, [count.known, built, mac]);
  const round = Math.min(ROUND, count.due + FRESH);
  return (
    <div class="page models keys">
      <header class="stack models-head">
        <h1>The keyboard</h1>
        <p class="lead">A model is a few thousand small moves, and each one is quicker without the mouse. These are Excel’s own keys, on a sheet that answers to them.</p>
        {touch && <p class="soft">There are no such keys on a phone. You can read here how each mission is done and go over the quick keys as cards. The missions themselves wait for your laptop.</p>}
      </header>
      {next && (
        <section class="models-next" aria-label="Next">
          <div class="keys-big"><Caps keys={shortest(next.keys[0], mac)} mac={mac} size="l" /></div>
          <div class="stack">
            <p class="models-tag"><mark>{built ? 'Next' : 'Start here'}</mark></p>
            <h2>{next.title}</h2>
            <Rich text={withKeys(next.say, mac)} />
            <div class="row"><Button kind="main" size="l" onClick={() => go('mission', next.id)}>{touch ? 'See how it is done' : 'Do it, half a minute'}</Button></div>
          </div>
        </section>
      )}
      <section class="section">
        <div class="topic-head"><div><h2>Quick keys</h2><p>{touch ? 'You see what to do and say which keys do it.' : 'You see what to do and press the keys.'} The ones you miss come back.</p></div><Button onClick={() => go('quickkeys')}>{`Go over ${round}, ${round > 12 ? '2 min' : '1 min'}`}</Button></div>
        <p class="keys-stand">{count.known ? `You know ${count.known} of ${count.all}.` : `There are ${count.all}, ten new ones at a time.`} {count.due > 0 && `${count.due === 1 ? 'One is' : `${count.due} are`} due today.`}</p>
      </section>
      {chapters.map((c) => {
        const rows = missions.filter((m) => m.chapter === c.id);
        return (
          <section key={c.id} class="section">
            <div class="topic-head"><div><h2>{c.name}</h2><p>{c.about}</p></div></div>
            <ul class="skill-rows">{rows.map((m) => <Row key={m.id} m={m} mac={mac} />)}</ul>
          </section>
        );
      })}
      <section class="section">
        <div class="topic-head"><div><h2>Every key</h2><p>{touch ? 'To look up.' : 'Press one to see what it does. The blue ones you know.'}</p></div></div>
        <div class="keys-board"><Board mac={mac} known={known} chosen={chosen} onPick={touch ? undefined : (k) => { pick(k === chosen ? null : k); }} /></div>
        {chosen && !touch ? <Uses name={chosen} mac={mac} all={() => pick(null)} /> : <details class="keys-all"><summary>All {commands.length} of them</summary><KeyList mac={mac} /></details>}
      </section>
    </div>
  );
}

function Row({ m, mac }: { m: Mission; mac: boolean }) {
  const best = bestOf(m.id);
  return (
    <li>
      <button type="button" class="skill-row model-row key-row" onClick={() => go('mission', m.id)}>
        <span><strong>{m.title}</strong><small><Rich text={withKeys(m.say, mac)} line /></small></span>
        <span class="key-row-caps">{m.chapter !== 'whole' && m.keys.slice(0, 2).map((id) => <Caps key={id} keys={shortest(id, mac)} mac={mac} size="s" />)}</span>
        <span class={`stand${best === 1 ? ' stand-solid' : ''}`}>{best === undefined ? many(par(m, mac), 'key') : best === 1 ? 'Shortest way' : 'Done'}</span>
      </button>
    </li>
  );
}

/** What one key of the keyboard is good for, alone and with others. */
function Uses({ name, mac, all }: { name: string; mac: boolean; all(): void }) {
  const list = commands.flatMap((c) => { const k = keysOf(c.id, mac).find((x) => tapsIn(x).some((t) => keysIn(t).includes(name))); return k ? [{ c, k }] : []; }), held = /^(Ctrl|Shift|Alt|Cmd)$/.test(name);
  return (
    <div class="stack" role="status">
      <p><strong>{held ? `${name} is held down with another key. ${many(list.length, 'command')} use it.` : list.length ? `${name} is in ${many(list.length, 'command')}.` : `${name} does nothing by itself here.`}</strong> <LinkButton onClick={all}>All the keys</LinkButton></p>
      <dl class="key-list key-uses">{list.slice(0, 40).map(({ c, k }) => <div key={c.id}><dt><Caps keys={k} mac={mac} /></dt><dd>{c.name}<small>{c.group}</small></dd></div>)}</dl>
    </div>
  );
}
