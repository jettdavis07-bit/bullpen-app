/** What the parts of this page share: a heading with its sentence, starting practice, and a skill's name inside a sentence. */
import type { ComponentChildren } from 'preact';
import { skill, type SkillId } from '~/core/skills';
import { startSession } from '~/practice/run';
import { toast } from '~/ui/dialogs';

/** One part of the page: what it comes to in words, and beside it the reasons. */
export function Part({ title, say, children }: { title: string; say?: ComponentChildren; children?: ComponentChildren }) {
  return <section class="prog-part"><header><h2>{title}</h2>{say}</header>{children && <div class="prog-body">{children}</div>}</section>;
}
export const practice = (id: SkillId): void => { if (!startSession({ only: { skill: id }, title: skill(id).name, back: 'progress' })) toast('Nothing here to practice yet.'); };
/** Names made of capitals keep them: "WACC", "IRR and MOIC". */
export const lower = (id: SkillId): string => skill(id).name.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase());
