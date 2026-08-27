import api from '@/utils/api'

export interface TermCreateResult {
  id: string
  mode: 'pty' | 'pipe'
}

export interface TermPollResult {
  data: string
  seq: number
  exited: boolean
  exitCode: number | null
  truncated: boolean
  mode: 'pty' | 'pipe'
}

export interface TermListItem {
  id: string
  mode: 'pty' | 'pipe'
  shell: string
  cwd: string
  cols: number
  rows: number
  exited: boolean
  exitCode: number | null
  createdAt: number
}

type ApiResult<T> = { code: number; msg: string; data: T }

export const termCreate = (opt: { cwd?: string; cols?: number; rows?: number }) =>
  api.post<ApiResult<TermCreateResult>>('/term/create', opt).then((v) => v.data)

export const termInput = (id: string, data: string) =>
  api.post<ApiResult<Record<string, never>>>('/term/input', { id, data }).then((v) => v.data)

export const termResize = (id: string, cols: number, rows: number) =>
  api.post<ApiResult<Record<string, never>>>('/term/resize', { id, cols, rows }).then((v) => v.data)

export const termPoll = (id: string, seq: number) =>
  api.get<ApiResult<TermPollResult>>('/term/poll', { params: { id, seq } }).then((v) => v.data)

export const termSync = (opt: { id: string; seq: number; data?: string; cols?: number; rows?: number }) =>
  api.post<ApiResult<TermPollResult>>('/term/sync', opt).then((v) => v.data)

export const termClose = (id: string) => api.post<ApiResult<Record<string, never>>>('/term/close', { id }).then((v) => v.data)

export const termList = () => api.get<ApiResult<TermListItem[]>>('/term/list').then((v) => v.data)
