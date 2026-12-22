import { describe, expect, it } from 'vitest'

import { parseGitLog } from './git-dates.ts'

const A = '.scratch/login/issues/01-a.md'
const B = '.scratch/login/issues/02-b.md'

// 新提交在前，和 git log 的顺序一致。
const LOG = [
  '\x00300',
  `diff --git a/${A} b/${A}`,
  `--- a/${A}`,
  `+++ b/${A}`,
  '@@ -3 +3 @@',
  '-**Status:** ready-for-agent',
  '+**Status:** done',
  '\x00200',
  `diff --git a/${B} b/${B}`,
  `--- /dev/null`,
  `+++ b/${B}`,
  '@@ -0,0 +1,2 @@',
  '+# B',
  '+**Status:** needs-triage',
  '\x00100',
  `diff --git a/${A} b/${A}`,
  `--- /dev/null`,
  `+++ b/${A}`,
  '@@ -0,0 +1,2 @@',
  '+# A',
  '+**Status:** ready-for-agent',
].join('\n')

describe('parseGitLog', () => {
  it('创建取最早提交，更新取最近提交，关闭取写入关闭状态行的提交', () => {
    const dates = parseGitLog(LOG)

    expect(dates.get(A)).toEqual({ createdAt: 100_000, updatedAt: 300_000, closedAt: 300_000 })
    expect(dates.get(B)).toEqual({ createdAt: 200_000, updatedAt: 200_000 })
  })
})
