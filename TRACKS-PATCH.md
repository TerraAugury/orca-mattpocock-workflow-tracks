# Track A / Track B patch

This repo (`TerraAugury/orca-mattpocock-workflow-tracks`) is a **fork** of `cnzgray/orca-mattpocock-workflow` (MIT, see `LICENSE`). Orca loads this folder as the development plugin `local.mattpocock-workflow` and shows the repo's `.scratch/<feature>/issues/` tickets with it, split by Track. Orca reloads the panel whenever the folder's files change, so the files on disk are what runs.

## Install

1. Clone it somewhere it can stay: `git clone https://github.com/TerraAugury/orca-mattpocock-workflow-tracks ~/Developer/orca-mattpocock-workflow`, then in it `git remote add upstream https://github.com/cnzgray/orca-mattpocock-workflow && git remote set-url --push upstream DISABLED`.
2. `orca plugin dev load <that folder>` and run the `--approve` command it prints.
3. If the store version of the plugin is installed too, turn it off so the two panels don't clash.

## Guardrails

- **Never push to upstream.** `origin` is this repo; `upstream` is the original author's repository, fetch-only (`git remote set-url --push upstream DISABLED`). Patch changes are pushed to `origin` `tracks-patch`.
- **The folder stays on `tracks-patch`**, the patched branch. `main` mirrors `upstream/main`. Move `main` with `git branch -f`, never with a checkout: any checkout in this folder makes Orca run that code at once.
- Upstream updates come in only through the steps below, never by merging `upstream/main` into `tracks-patch`. To pick up someone else's patch change, `git pull --ff-only origin tracks-patch`.

## The patch

The commits on `tracks-patch` on top of upstream `main` (`git log --oneline main..tracks-patch`):

| Change | Files | Why |
|---|---|---|
| Bold `**Status:**`, `**Blocked by:**` and `**Parent:**` lines; `done`, `wontfix`, `deferred` and `superseded` count as closed, a comma or semicolon after them ignored | `src/core/markdown.ts` | tickets written with bold Status lines and closed with `done` otherwise all show as Open |
| Needs triage counts the `needs-triage` label; "Stalled" is renamed "Waiting on a human" | `src/core/metrics.ts`, `src/protocol/i18n.ts` | without bug/enhancement labels, upstream counts every open ticket as needing triage |
| Ticket dates come from git history | `src/adapters/markdown/git-dates.ts`, `src/adapters/markdown/tracker.ts`, `src/worker/backend-resolver.ts`, `src/worker/snapshot-library.ts` | upstream turns Flow and Freshness off for local tickets |
| `**Track:** A` / `B` becomes a `track-a` / `track-b` label; the Tickets tab gets a Track filter row (status counts follow the track, track counts follow the status) | `src/core/markdown.ts`, `src/panel/ticket-view.ts`, `src/panel/tickets-view.tsx`, `src/protocol/i18n.ts` | tickets are split between Track A and Track B |

`scripts/tracks-check.ts` prints the Overview numbers for a repo worktree. This file, the script and the pointer lines in `README.md`, `AGENTS.md` and `CLAUDE.md` are part of the patch too.

## Taking an upstream update

Do the rebase in a side worktree, so the live folder changes once, at the end, to code that has passed the checks. `<folder>` is where this checkout lives.

1. **Check.** In `<folder>`: `git status --short` prints nothing and `git branch --show-current` prints `tracks-patch`.
2. **Fetch.** `git fetch upstream --tags`, then `git log --oneline main..upstream/main`. If it prints nothing, there is no update: stop here.
3. **Move `main`.** `git branch -f main upstream/main`.
4. **Rebase in a side worktree.**
   ```sh
   git worktree add -b tracks-next ../omw-next tracks-patch
   cd ../omw-next && pnpm install && git rebase main
   ```
   On a conflict, keep upstream's change and re-apply the patch's intent from the table above. If upstream now does the same thing itself, drop that part of the patch. For a conflict in `dist/`, take either side: the build in step 5 regenerates it.
5. **Verify** (in `../omw-next`). Every command passes: `pnpm typecheck && pnpm test && pnpm build`. Commit the regenerated `dist/` if it changed. Then run `node --experimental-strip-types --no-warnings scripts/tracks-check.ts <a worktree of your repo>`. It is done when every Flow value is a number and `needsTriage` equals the number of tickets whose Status is `needs-triage` in that worktree.
6. **Swap.** Back in `<folder>`: `git reset --hard tracks-next`. Orca reloads the panel once. Then `git worktree remove ../omw-next && git branch -D tracks-next`, and `git push --force-with-lease origin tracks-patch main` (the rebase rewrote `tracks-patch`; tell whoever else uses it to `git reset --hard origin/tracks-patch`).
7. **Approve if asked.** If upstream asks for new access (capabilities, commands, panels), the plugin stops until it is approved again. `orca plugin dev load <folder>` prints the `--approve` command. Approving is the user's decision: give them the command to run.

To roll back after step 6: `git reset --hard tracks-patch@{1}`.
