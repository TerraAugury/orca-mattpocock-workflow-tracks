/**
 * 本地补丁：本地工单的时间取自 git 历史，而不是文件时间。
 * 创建 = 加入文件的提交，更新 = 最近一次改它的提交，关闭 = 最近一次写入关闭状态行的提交。
 * 一次 `git log -p` 扫完整个 `.scratch`，按 HEAD 缓存；不是 git 仓库时返回 undefined。
 */
import { markdownState } from '../../core/markdown.ts'
import type { CommandRunner } from '../../core/ticket.ts'

/** 一张工单的 git 时间（毫秒）。 */
export interface GitTicketDates {
  readonly createdAt: number
  readonly updatedAt: number
  readonly closedAt?: number
}

/** 按工单路径（`.scratch/<feature>/issues/<name>`）给出 git 时间。 */
export type GitDatesReader = (
  workspaceRoot: string,
) => Promise<ReadonlyMap<string, GitTicketDates> | undefined>

/**
 * 创建带 HEAD 缓存的读取器。
 * @param run - 命令执行器。
 * @returns 读取器；git 不可用时返回 undefined，调用方退回文件时间。
 */
export function createGitDatesReader(run: CommandRunner): GitDatesReader {
  const cache = new Map<string, { head: string; dates: ReadonlyMap<string, GitTicketDates> }>()
  return async (workspaceRoot) => {
    try {
      const head = (await run('git', ['rev-parse', 'HEAD'], { cwd: workspaceRoot })).stdout.trim()
      const hit = cache.get(workspaceRoot)
      if (hit?.head === head) return hit.dates
      const log = await run(
        'git',
        ['log', '-p', '--unified=0', '--no-renames', '--relative', '--format=%x00%ct', '--',
          ':(glob).scratch/*/issues/*.md'],
        { cwd: workspaceRoot, timeoutMs: 60_000 },
      )
      const dates = parseGitLog(log.stdout)
      cache.set(workspaceRoot, { head, dates })
      return dates
    } catch {
      return undefined
    }
  }
}

/**
 * 解析 `git log -p --format=%x00%ct` 的输出（新提交在前）。
 * @param output - git 的标准输出。
 * @returns 每个路径的创建、更新与关闭时间。
 */
export function parseGitLog(output: string): ReadonlyMap<string, GitTicketDates> {
  const dates = new Map<string, { createdAt: number; updatedAt: number; closedAt?: number }>()
  let time = 0
  let path: string | undefined
  for (const line of output.split('\n')) {
    if (line.startsWith('\0')) {
      time = Number(line.slice(1)) * 1000
      path = undefined
    } else if (line.startsWith('+++ ')) {
      path = line.startsWith('+++ b/') ? line.slice(6) : undefined
      if (path === undefined) continue
      const seen = dates.get(path)
      if (seen === undefined) dates.set(path, { createdAt: time, updatedAt: time })
      else seen.createdAt = time
    } else if (path !== undefined && line.startsWith('+') && markdownState(line.slice(1)) === 'closed') {
      const seen = dates.get(path)
      if (seen !== undefined) seen.closedAt ??= time
    }
  }
  return dates
}
