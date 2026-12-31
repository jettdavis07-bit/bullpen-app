/** Where it starts: open the store, load the list of questions, draw the first screen, then look for Claude and a voice. */
import { render } from 'preact';
import { me, openStore, setCatalog } from '~/core/app';
import { findClaude } from '~/core/ai';
import { readCatalog } from '~/core/catalog';
import { keepHere, onReload, startWith } from '~/core/platform';
import { startRouter } from '~/core/router';
import { findVoice } from '~/core/voice';
import { screens as deals } from '~/deals/screens';
import { screens as firms } from '~/firms/screens';
import { rows } from '~/generated/catalog';
import { screens as interviews } from '~/interview/screens';
import { screens as keys } from '~/keys/screens';
import { screens as learn } from '~/learn/screens';
import { screens as models } from '~/models/screens';
import { screens as progress } from '~/progress/screens';
import { screens as puzzle } from '~/puzzle/screens';
import { Today } from '~/today/Today';
import { Welcome } from '~/today/Welcome';
import { Shell, type Screen, type Sheet } from '~/ui/Shell';
import { draftNow, putDraft } from '~/ui/task/draft';
import { screens as words } from '~/words/screens';

const SHEETS: Sheet[] = [
  { id: 'today', name: 'Today', icon: 'calendar', also: Object.keys(puzzle) },
  { id: 'practice', name: 'Practice', icon: 'pencil', also: ['skill', ...Object.keys(learn), ...Object.keys(words)] },
  { id: 'models', name: 'Models', icon: 'sheet', also: [...Object.keys(models), ...Object.keys(keys)] },
  { id: 'deals', name: 'Deals', icon: 'folder', also: Object.keys(deals) },
  { id: 'interviews', name: 'Interviews', icon: 'talk', also: Object.keys(interviews) },
  { id: 'firms', name: 'Firms', icon: 'building', also: Object.keys(firms) },
  { id: 'progress', name: 'Progress', icon: 'chart', also: Object.keys(progress) },
];
const SCREENS: Record<string, Screen> = {
  today: { load: async () => Today },
  practice: { load: async () => (await import('~/practice/Practice')).Practice },
  skill: { guest: true, load: async () => (await import('~/practice/SkillPage')).SkillPage },
  session: { load: async () => (await import('~/practice/Session')).Session, full: true },
  preferences: { load: async () => (await import('~/settings/Preferences')).Preferences },
  ...learn, ...interviews, ...firms, ...progress, ...puzzle, ...words, ...models, ...keys, ...deals,
};

onReload(draftNow);
startWith((data) => {
  putDraft(data);
  setCatalog(readCatalog(rows));
  startRouter();
  void openStore().then(() => {
    render(<Shell sheets={SHEETS} screens={SCREENS} welcome={Welcome} />, document.getElementById('app')!);
    void findClaude();
    findVoice();
    if (me.get().since) void keepHere(); // from the second visit on: some browsers ask the person, and the first visit has questions enough
  });
});
