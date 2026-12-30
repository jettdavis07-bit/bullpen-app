/** What the lessons about yourself share: the short ways to write one, and how long words take out loud. */
export * from '~/learn/kit';
export { clock } from '~/core/fmt';

/** Words a minute, the pace the Stories page counts with. */
const PACE = 150;
export const countOf = (said: string): number => said.split(/\s+/).filter(Boolean).length;
export const secondsOf = (words: number): number => Math.round((words / PACE) * 60);
