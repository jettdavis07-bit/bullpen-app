/** The way on from a step. The page presses it when someone presses Enter. */
import { Button } from '~/ui/controls';

export const GO_ON = 'go-on';
export function GoOn({ onClick, children = 'Go on', quiet = false }: { onClick(): void; children?: string; /** There is something to do here first, though nobody has to. */ quiet?: boolean }) {
  return <div class="step-foot"><Button id={GO_ON} kind={quiet ? 'plain' : 'main'} after="right" onClick={onClick}>{children}</Button></div>;
}
