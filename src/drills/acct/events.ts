/** "Walk me through the three statements", for every event the accounting engine knows. */
import type { Drill } from '~/core/exercise';
import { EVENTS } from '~/finance/events';
import { quickDrill, walkDrill } from '../walks';

export const drills: Drill[] = EVENTS.flatMap((e) => [walkDrill(e), quickDrill(e)]).filter((d): d is Drill => !!d);
