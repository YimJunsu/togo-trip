import type { VisitRepository } from '../repositories'
import { store } from './store'

export const mockVisitRepo: VisitRepository = {
  async listMine(userId) {
    return (store.visitMarks[userId] ?? []).map((mark) => ({ ...mark }))
  },

  async setMark(userId, regionCode, level) {
    const rest = (store.visitMarks[userId] ?? []).filter(
      (mark) => mark.regionCode !== regionCode,
    )
    store.visitMarks[userId] =
      level === 0
        ? rest
        : [...rest, { regionCode, level, updatedAt: new Date().toISOString() }]
  },
}
