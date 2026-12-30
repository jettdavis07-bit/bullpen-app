/** Every kind of question and block on one page. `node test/gallery/open.mjs` builds it and takes pictures. */
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { Blocks } from '~/ui/Blocks';
import { Dialogs, Toasts } from '~/ui/dialogs';
import { Keypad } from '~/ui/Keypad';
import { TaskView } from '~/ui/task/TaskView';
import { blocks, samples } from './tasks';

const show = new URLSearchParams(location.search).get('show') ?? 'number', sure = location.search.includes('sure');
function Gallery() {
  const [n, set] = useState(0);
  if (show === 'blocks') return <div class="page stack" style={{ '--gap': '48px' }}><Blocks of={blocks} /></div>;
  return <div class="session-body" key={n}><TaskView task={samples[show as keyof typeof samples]} id={show} askSure={sure} onResult={() => {}} onNext={() => set(n + 1)} /></div>;
}
render(<><Gallery /><Dialogs /><Toasts /><Keypad /></>, document.getElementById('app')!);
