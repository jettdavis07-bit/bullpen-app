/** "Something looks wrong here." Kept in a list, so mistakes in the app can be found and fixed. */
import { useState } from 'preact/hooks';
import { kit } from '~/core/app';
import type { Exercise } from '~/core/exercise';
import { shortDay, dayOf } from '~/core/time';
import { Button, LinkButton, TextArea } from '~/ui/controls';
import { openDialog, toast } from '~/ui/dialogs';
import { useSource } from '~/ui/hooks';
import { words } from '~/ui/Rich';

export interface Flag { item: string; id: string; title: string; note: string; at: number }
export const flags = kit.shelf<Flag>('flags');
export const flagList = (): string => flags.all().map((f) => `${f.id} (${shortDay(dayOf(f.at))}): ${f.title}\n${f.note || 'No note.'}`).join('\n\n');

export function FlagIt({ ex }: { ex: Exercise }) {
  const all = useSource(flags), has = all.get(ex.id);
  if (has) return <LinkButton onClick={() => flags.remove(ex.id)}>Take the flag off</LinkButton>;
  return <LinkButton onClick={() => void openDialog('Something looks wrong', (close) => <Form ex={ex} close={close} />)}>Something looks wrong</LinkButton>;
}
function Form({ ex, close }: { ex: Exercise; close(): void }) {
  const [note, type] = useState('');
  const save = () => { flags.put(ex.id, { item: ex.item, id: ex.id, title: words(ex.title).slice(0, 200), note: note.trim(), at: Date.now() }); close(); toast('Noted. It is on your list in Preferences.'); };
  return (
    <div class="stack">
      <h2>What looks wrong?</h2>
      <p class="soft">It goes on a list only you can see. You can copy the list from Preferences and give it to whoever is fixing the app.</p>
      <TextArea label="In a few words" value={note} onInput={type} max={600} autoFocus onEnter={save} placeholder="The tax rate says 25% but the answer uses 30%" />
      <div class="row dialog-actions"><Button kind="main" onClick={save}>Put it on the list</Button><Button onClick={() => close()}>Cancel</Button></div>
    </div>
  );
}
