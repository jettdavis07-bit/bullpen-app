/** Preferences: how sessions run, what counts, how it looks, and the person's own data. */
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { me, store, syncState } from '~/core/app';
import { codeHome, copyText, framed, saveFile } from '~/core/platform';
import { ai } from '~/core/ai';
import { speaker } from '~/core/voice';
import { many } from '~/core/fmt';
import { longDay, today } from '~/core/time';
import { flagList, flags } from '~/practice/flags';
import { Button, Choices, LinkButton, OutLink, Switch, TextInput } from '~/ui/controls';
import { askFirst, openDialog, toast } from '~/ui/dialogs';
import { useSource, useTitle } from '~/ui/hooks';
import { aboutCopy, type About } from './copy';

/** Claude draws these itself, and hides them where they are not offered. */
const Theirs = ({ tag }: { tag: 'claude-share' | 'claude-comment' }) => h(tag as 'span', null);

/** Asks what to do with a copy, and says whose it is. */
function Load({ about: a, me: mine, close }: { about: About; me: string; close(how?: 'add' | 'back'): void }) {
  const theirs = !!a.name && !!mine && a.name.toLowerCase() !== mine.toLowerCase();
  return (
    <div class="stack">
      <h2>Load a copy</h2>
      <p>It {a.day ? `is from ${longDay(a.day)}` : 'does not say when it was made'}{a.name ? `, the name on it is ${a.name},` : ''} and it holds {many(a.answers, 'answer')}.</p>
      {theirs && <p class="field-problem">You are {mine} here. If this copy is not yours, their answers and stories get mixed with your own.</p>}
      <div class="big-choices on-page">
        <button type="button" class="big-choice" onClick={() => close('add')}><strong>Add what is missing</strong><span>Brings back what you deleted, and what was never here. Nothing you have now changes.</span></button>
        <button type="button" class="big-choice" onClick={() => close('back')}><strong>Put everything back as it was then</strong><span>Also undoes what you have changed since. What is new since then stays.</span></button>
      </div>
      <div class="row dialog-actions"><Button autoFocus onClick={() => close()}>Cancel</Button></div>
    </div>
  );
}

export function Preferences() {
  const p = useSource(me), claude = useSource(ai), voice = useSource(speaker), marked = useSource(flags), sync = useSource(syncState), [busy, work] = useState(false), home = codeHome();
  useTitle('Preferences');
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    work(true);
    try { await action(); } catch { toast('That did not finish. Check your work and try again.'); } finally { work(false); }
  };
  const save = async () => {
    const { file, whole } = await store.copy(), r = await saveFile(`bullpen-${today()}${whole ? '' : '-partial'}.json`, JSON.stringify(file, null, 1));
    toast(r === 'declined' ? 'Nothing was saved.' : r !== 'saved' ? 'This view cannot save files.' : whole ? 'Saved to your downloads.' : 'Saved to your downloads. Your account did not answer, so models and interviews from other devices may be missing.', undefined, whole ? undefined : 9000);
  };
  const restore = async (f: File | undefined) => {
    if (!f) return;
    let file: unknown, about: About;
    try { file = JSON.parse(await f.text()); about = aboutCopy(file); } catch { toast('That file is not a Bullpen copy.'); return; }
    const how = await openDialog<'add' | 'back'>('Load a copy', (close) => <Load about={about} me={me.get().name} close={close} />);
    if (!how) return;
    try { const r = await store.restore(file, how); toast(r.changed ? `${many(r.changed, 'thing')} came back.` : 'Nothing in this copy was missing.', r.changed ? { label: 'Undo', run: () => void run(r.undo) } : undefined); } catch { toast('The restore did not finish. Check your work before trying again.'); }
  };
  const over = async () => { if (await askFirst({ title: 'Start over?', text: `This erases every answer, model, story and date, here${framed() ? ' and in your account' : ''}. It cannot be undone. Save a copy first if you might want it back.`, yes: 'Erase everything', danger: true })) { await store.startOver(); toast('Everything is gone. Welcome back.'); } };
  return (
    <div class="page read">
      <header class="page-head"><h1>Preferences</h1></header>
      <div class="prefs">
        <section>
          <h2>You</h2>
          <TextInput label="Name on the plate" value={p.name} onInput={(name) => me.set({ name })} max={24} />
          <TextInput label="What you are going for" value={p.target} onInput={(target) => me.set({ target })} max={40} />
          <TextInput label="School" value={p.school} onInput={(school) => me.set({ school })} max={60} note="Only used in practice interviews and prep sheets." />
          <TextInput label="Year" value={p.year} onInput={(year) => me.set({ year })} max={30} />
        </section>
        <section>
          <h2>Sessions</h2>
          <Choices label="A session runs about" options={[{ value: 5, label: '5 min' }, { value: 10, label: '10 min' }, { value: 20, label: '20 min' }]} value={p.minutes} onChange={(minutes) => me.set({ minutes })} />
          <Switch label="Ask how sure I am" note="Shows you later whether your gut is right." checked={p.askSure} onChange={(askSure) => me.set({ askSure })} />
          <Switch label="Quiet mode" note="No questions that need talking or long typing. Good for a library or a bus." checked={p.silent} onChange={(silent) => me.set({ silent })} />
          {voice.can && <Switch label="Read interviewers out loud" checked={p.aloud} onChange={(aloud) => me.set({ aloud })} />}
        </section>
        <section>
          <h2>What counts toward how ready you are</h2>
          <Switch label="Oil and gas" note="For energy groups, and most banks in Houston." checked={p.also.includes('energy')} onChange={(on) => me.set({ also: on ? [...p.also, 'energy'] : p.also.filter((x) => x !== 'energy') })} />
          <Switch label="Founder finance" note="Cap tables, term sheets, unit economics." checked={p.also.includes('founder')} onChange={(on) => me.set({ also: on ? [...p.also, 'founder'] : p.also.filter((x) => x !== 'founder') })} />
        </section>
        <section>
          <h2>Look</h2>
          <Choices label="Theme" options={[{ value: 'auto', label: framed() ? 'Same as Claude' : 'Same as this device' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={p.theme} onChange={(theme) => me.set({ theme })} />
        </section>
        {marked.size > 0 && (
          <section>
            <h2>Questions you flagged</h2>
            <ul class="end-lines">{flags.all().map((f) => <li key={f.id} style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span>{f.title}{f.note && <small class="dim" style={{ display: 'block' }}>{f.note}</small>}</span><LinkButton onClick={() => flags.remove(f.id)}>Remove</LinkButton></li>)}</ul>
            <div class="row"><Button icon="copy" onClick={() => void copyText(flagList()).then((ok) => toast(ok ? 'Copied.' : 'This view cannot copy.'))}>Copy the list</Button>{home && <OutLink kind="plain" href={`${home}/issues/new/choose`}>Tell us on GitHub</OutLink>}</div>
          </section>
        )}
        <section>
          <h2>Your data</h2>
          <p class="soft">{sync === 'nowhere'
            ? 'This browser does not let Bullpen keep anything, so your work is gone when you close this page. Save a copy before you leave.'
            : !store.keeps
              ? `This browser keeps nothing, so your work is saved only in your Claude account, where only you can see it.${sync === 'stuck' ? ' The last changes have not arrived there yet. Leave this page open, or save a copy.' : ''}`
              : !framed() && sync !== 'saved' && sync !== 'stuck'
                ? 'Your work is saved in this browser and nowhere else. A browser can clear what a page has saved, and Safari does that after a week without a visit. Save a copy now and then.'
                : sync === 'stuck'
                  ? 'Your work is saved on this device. Your Claude account has not taken the last changes yet, and Bullpen keeps trying.'
                  : sync !== 'local' && sync !== 'starting'
                    ? 'Your work is saved on this device and in your Claude account, where only you can see it.'
                    : 'Your work is saved on this device. It joins your Claude account when this page can reach it.'} {claude === 'ready' ? 'Conversations use your own Claude plan.' : ''}</p>
          <div class="row">
            <Button icon="save" busy={busy} onClick={() => void run(save)}>Save a copy</Button>
            <label class="btn btn-plain btn-m">Load a copy<input disabled={busy} type="file" class="vh" accept=".json,application/json" onChange={(e) => { const file = e.currentTarget.files?.[0]; void run(() => restore(file)); e.currentTarget.value = ''; }} /></label>
            <Button kind="danger" disabled={busy} onClick={() => void run(over)}>Start over</Button>
          </div>
          <div class="row"><Theirs tag="claude-share" /><Theirs tag="claude-comment" /></div>
        </section>
        {home && (
          <section>
            <h2>About Bullpen</h2>
            <p class="soft">Bullpen is free, and everyone can read its code. AI models wrote almost all of it, and no banker has checked it yet, so an answer can still be wrong. When you find one, press “Something looks wrong” under it and tell us.</p>
            <div class="row"><OutLink kind="plain" href={home}>See the code</OutLink><OutLink kind="plain" href={`${home}/issues/new/choose`}>Report a mistake or an idea</OutLink></div>
          </section>
        )}
      </div>
    </div>
  );
}
