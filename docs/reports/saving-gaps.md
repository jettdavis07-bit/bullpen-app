# Two gaps in the saving, after H1

H1 is done and in `main`. Trying it with a second device showed two ways in which work could still be lost or mixed up. Both are repaired here, on `work/saving-gaps`, from `main` at `50b492a`. Start with `test/devices/`.

## What changed for somebody who uses the app

- **Interviews.** An interview lies open on a laptop that has no connection, and the phone goes on with it. When the laptop was put away or the page was left, it saved its own older copy, and both devices lost the answers from the phone. Now they stay, and the laptop says that the interview went on elsewhere.
- **Models.** A model was started again with other numbers on the phone. A laptop that still had the sheet from before showed it under the new numbers. Now it opens empty, or with what was filled in since. The same could happen on one device, after a model had been improved or when a saved copy was added back, and that is repaired too.

## How it works

- **What nobody did does not win.** The clock of an interview, the pause when the page goes out of sight and the save on the way out used to count as new work, with the time of that moment. They go through `live.drift` now (`write(..., 'itself')` in `src/core/store.ts`): the cell becomes newer by 1/1024 of a millisecond only, so any answer given anywhere since is newer. Nothing in the format of what is saved has changed.
- **A model remembers when it was begun** with its numbers (`from` in `src/models/shelf.ts`). A sheet from before that is not opened (`bigGet(key, from)`). Lines from older versions have no `from` and open as they did.
- "Add what is missing" in the settings brings a sheet back with its own age and not as a new one.

## How it was checked

- Before the repair, 6 of the new tests failed on `main`, each in the way described above. Two more were written later and failed first as well: a clock that is days ahead, and the copy that is added back.
- The neighbors were tried as well: a deal or a model that is only left open offline takes nothing back, which was so before. An answer or a formula that somebody really put in offline is kept and sent, and when it gives way to a later one the open page says so.
- All 10,989 tests pass and 2 are skipped, `npm run check` is clean and the app builds. Each part of the repair was taken out once, and a test failed every time.

## What had to be decided, and what is left

- **When somebody really answers on both devices while one is offline, the later answer wins**, and with it that whole interview. An open page says that it changed elsewhere, a closed one cannot. Keeping both would need a second copy of the interview.
- A page that still runs the version before this one saves the old way until it is loaded again.
- When the laptop has heard that the model was started again and cannot reach the account, the model does not open and the page says to check the connection. It cannot know whether something was filled in on the phone.
- Nobody has looked at the screens: there was no browser where this was built. No screen was changed, only when the messages that exist already appear.
