import type { PracticeSession, QuestionBank } from '../types/quiz'

export function latestActiveSession(sessions: PracticeSession[]) {
  let latest: PracticeSession | undefined
  for (const session of sessions) {
    if (session.status === 'active' && (!latest || Date.parse(session.updatedAt) > Date.parse(latest.updatedAt))) {
      latest = session
    }
  }
  return latest
}

export function recentPracticeBanks(banks: QuestionBank[], sessions: PracticeSession[]) {
  const lastActivity = new Map<string, number>()
  for (const session of sessions) {
    const time = Date.parse(session.updatedAt)
    if (time > (lastActivity.get(session.bankId) ?? -Infinity)) lastActivity.set(session.bankId, time)
  }
  return banks.filter(bank => lastActivity.has(bank.id))
    .sort((a, b) => lastActivity.get(b.id)! - lastActivity.get(a.id)!)
    .slice(0, 5)
}
