// Patch check: the Overview metrics the panel would show for a repo worktree.
// Usage: node --experimental-strip-types --no-warnings scripts/tracks-check.ts <repo worktree>
import { createNodeWorkspaceFiles } from '../src/adapters/markdown/files.ts'
import { createGitDatesReader } from '../src/adapters/markdown/git-dates.ts'
import { createMarkdownTracker } from '../src/adapters/markdown/tracker.ts'
import { classifyTickets } from '../src/core/classify.ts'
import { computeMetrics } from '../src/core/metrics.ts'
import { TRACKER_LABELS } from '../src/protocol/labels.ts'
import { createCommandRunner } from '../src/worker/subprocess-runner.ts'

const root = process.argv[2]
if (root === undefined) throw new Error('pass a repo worktree path')
const tracker = createMarkdownTracker({
  files: createNodeWorkspaceFiles(),
  now: Date.now,
  gitDates: createGitDatesReader(createCommandRunner()),
})
const snapshot = await tracker.fetchSnapshot(root)
const tickets = classifyTickets(snapshot.tickets, TRACKER_LABELS)
const m = computeMetrics({
  tickets,
  total: snapshot.total,
  now: snapshot.fetchedAt,
  timestamps: tickets.some((ticket) => ticket.closedAt !== undefined),
  blockersFinalized: true,
  labels: TRACKER_LABELS,
})
console.log({
  tickets: snapshot.total,
  openBacklog: m.openBacklog,
  needsTriage: m.needsTriage,
  waitingOnAHuman: m.stalled,
  openedLast30Days: m.openedLast30Days.value,
  closedLast30Days: m.closedLast30Days.value,
  netFlow: m.netFlow.value,
})
