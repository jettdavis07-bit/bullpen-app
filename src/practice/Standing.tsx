/** How well someone knows a skill, as four cells and a word. */
import { STANDING, standing, type SkillState, type Standing as Level } from '~/core/mastery';

const CELLS: Record<Level, number> = { untried: 0, shaky: 1, coming: 2, solid: 3, strong: 4 };
export const Cells = ({ of }: { of: SkillState }) => { const n = CELLS[standing(of)]; return <span class="stand-cells" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} class={i <= n ? 'on' : undefined} />)}</span>; };
export const StandingWord = ({ of }: { of: SkillState }) => { const s = standing(of); return <span class={`stand stand-${s}`}>{STANDING[s]}</span>; };
