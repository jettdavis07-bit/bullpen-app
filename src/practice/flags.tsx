/** "Something looks wrong here." Kept in a list, so mistakes in the app can be found and fixed. */
import { useState } from 'preact/hooks';
import { kit } from '~/core/app';
import type { Exercise } from '~/core/exercise';
import { codeHome } from '~/core/platform';
import { shortDay, dayOf } from '~/core/time';
import { Button, LinkButton, OutLink, TextArea } from '~/ui/controls';
import { openDialog, toast } from '~/ui/dialogs';
import { useSource } from '~/ui/hooks';
import { words } from '~/ui/Rich';
import { asked, told } from './AskAbout';

export interface Flag { item: string; id: string; title: string; note: string; at: number }
export const flags = kit.shelf<Flag>('flags');
export const flagList = (): string => flags.all().map((f) => `${f.id} (${shortDay(dayOf(f.at))}): ${f.title}\n${f.note || 'No note.'}`).join('\n\n');

/** The beginning of a text, as much of it as fits into a web address. */
function fit(s: string, room: number): string {
  let all = [...s];
  while (encodeURIComponent(all.join('')).length > room) all = all.slice(0, Math.floor(all.length * 0.9));
  return all.length === [...s].length ? s : `${all.join('').trimEnd()} …`;
}
/** The form for a wrong answer on GitHub, with the question filled in. The names are those in .github/ISSUE_TEMPLATE/1-wrong-answer.yml. Nothing is sent before the person presses the button there. */
export const reportUrl = (home: string, ex: Exercise, note: string): string =>
  `${home}/issues/new?${new URLSearchParams({ template: '1-wrong-answer.yml', title: fit(`Wrong answer: ${words(ex.title)}`, 300), question: fit(asked(ex), 2800), says: fit(told(ex), 2000), right: fit(note, 1500), where: ex.id }).toString()}`;

export function FlagIt({ ex }: { ex: Exercise }) {
  const all = useSource(flags), has = all.get(ex.id);
  if (has) return <LinkButton onClick={() => flags.remove(ex.id)}>Take the flag off</LinkButton>;
  return <LinkButton onClick={() => void openDialog('Something looks wrong', (close) => <Form ex={ex} close={close} />)}>Something looks wrong</LinkButton>;
}
function Form({ ex, close }: { ex: Exercise; close(): void }) {
  const [note, type] = useState(''), home = codeHome();
  const save = () => { flags.put(ex.id, { item: ex.item, id: ex.id, title: words(ex.title).slice(0, 200), note: note.trim(), at: Date.now() }); close(); toast('Noted. It is on your list in Preferences.'); };
  return (
    <div class="stack">
      <h2>What looks wrong?</h2>
      <p class="soft">{home ? 'Write it down, and then tell us if you can. That opens a form on GitHub with the question filled in. You need a free account there, and everyone can read what you send. Your own list stays private.' : 'It goes on a list only you can see. You can copy the list from Preferences and give it to whoever is fixing the app.'}</p>
      <TextArea label="In a few words" value={note} onInput={type} max={600} autoFocus onEnter={save} placeholder="The tax rate says 25% but the answer uses 30%" />
      <div class="row dialog-actions">{home && <OutLink kind="main" href={reportUrl(home, ex, note.trim())} onClick={save}>Tell us on GitHub</OutLink>}<Button kind={home ? 'plain' : 'main'} onClick={save}>Put it on {home ? 'my' : 'the'} list</Button><Button onClick={() => close()}>Cancel</Button></div>
    </div>
  );
}
