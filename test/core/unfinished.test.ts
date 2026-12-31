// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { kit, merge, Store } from '~/core/store';
import { keepDraft } from '~/ui/task/draft';

describe('keeping unfinished work', () => {
  it('ignores local saves and blocks a delayed edit when another screen wins', async () => {
    const db = new Store();
    db.write('models', { first: { step: 1 } });
    const view = db.watchCell('models', 'first'), newer = vi.fn();
    const off = view.onChange(newer);
    db.write('models', { first: { step: 2 } });
    view.wrote();
    db.write('models', { second: { step: 1 } });
    await Promise.resolve();
    expect(view.current()).toBe(true);
    expect(newer).not.toHaveBeenCalled();
    db.write('models', { first: { step: 3 } });
    if (view.current()) db.write('models', { first: { step: 1 } });
    await Promise.resolve();
    expect(newer).toHaveBeenCalledOnce();
    expect(db.cells('models').first[1]).toEqual({ step: 3 });
    off();
  });
  it('keeps numbers per tab through a reload and forgets a submitted answer', async () => {
    const response = { kind: 'number' as const, values: { a: '21.5' } };
    keepDraft('sum', response);
    vi.resetModules();
    const again = await import('~/ui/task/draft');
    expect(again.draftFor('sum', 'number')).toEqual(response);
    expect(again.draftFor('other', 'number')).toBeNull();
    again.keepDraft('sum', null);
    vi.resetModules();
    expect((await import('~/ui/task/draft')).draftFor('sum', 'number')).toBeNull();
  });
  it('leaves no draft after Start over', async () => {
    const current = await import('~/core/app');
    (await import('~/ui/task/draft')).keepDraft('first', { kind: 'word', value: 'cash' });
    await current.store.startOver();
    expect((await import('~/ui/task/draft')).draftFor('first', 'word')).toBeNull();
  });
  it('restores a story from before separate fields, including Undo', async () => {
    const db = new Store(), stories = kit(db).parts<{ title: string }>('stories');
    stories.put('one', { title: 'old' });
    const backup = db.dump();
    stories.patch('one', { title: 'recent' });
    const action = await db.restore(backup, 'back');
    expect(stories.one('one')?.title).toBe('old');
    await action.undo();
    expect(stories.one('one')?.title).toBe('recent');
  });
  it('reads an old story, merges the two parts edited offline and respects removal and Undo', () => {
    const a = new Store(), b = new Store(), legacy = { title: 'First', what: 'old', result: 'old' };
    for (const device of [a, b]) device.write('stories', { story: legacy });
    const left = kit(a).parts<typeof legacy>('stories'), right = kit(b).parts<typeof legacy>('stories');
    expect(left.one('story')).toEqual(legacy);
    left.patch('story', { what: 'home' });
    right.patch('story', { result: 'school' });
    for (const [key, cell] of Object.entries(merge(a.cells('stories'), b.cells('stories')))) if (key !== 'story') a.write('stories', { [key]: cell[1] });
    expect(left.all()).toEqual([{ id: 'story', title: 'First', what: 'home', result: 'school' }]);
    const undo = left.remove('story');
    expect(left.all()).toEqual([]);
    undo();
    expect(left.one('story')?.result).toBe('school');
  });
});
