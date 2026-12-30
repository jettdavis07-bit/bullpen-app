/** Where people stopped, one bookmark for each lesson that was started and not finished. */
import { kit } from '~/core/app';
import type { Bookmark } from './place';

export const bookmarks = kit.shelf<Bookmark>('bookmarks');
