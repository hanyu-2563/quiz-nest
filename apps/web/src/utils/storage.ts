import { migrateV1ToV2 } from './storageMigration'
import {
  defaultPracticeSettings,
  isRecord,
  normalizeLocalDataV2,
} from './storageSchema'
import {
  createDefaultLocalData,
  migrateV2ToV3,
  validateLocalDataV3,
  type LocalDataV3,
} from './localData'

export const V1_STORAGE_KEY = 'quiznest.local-data.v1'
export const V2_STORAGE_KEY = 'quiznest.local-data.v2'
export const V3_STORAGE_KEY = 'quiznest.local-data.v3'
export const QUIZNEST_STORAGE_KEY = V3_STORAGE_KEY
export type QuizNestLocalData = LocalDataV3
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export { createDefaultLocalData, defaultPracticeSettings, normalizeLocalDataV2 }
export interface StorageState {
  data: LocalDataV3
  error: string | null
  locked: boolean
}

export function loadStorageState(
  storage: StorageLike = localStorage,
): StorageState {
  try {
    const rawV3 = storage.getItem(V3_STORAGE_KEY)
    if (rawV3 !== null)
      return {
        data: validateLocalDataV3(JSON.parse(rawV3)),
        error: null,
        locked: false,
      }
    const rawV2 = storage.getItem(V2_STORAGE_KEY)
    const rawV1 = rawV2 === null ? storage.getItem(V1_STORAGE_KEY) : null
    if (rawV2 === null && rawV1 === null)
      return { data: createDefaultLocalData(), error: null, locked: false }
    const parsed = JSON.parse(rawV2 ?? rawV1!)
    if (
      !isRecord(parsed) ||
      !Array.isArray(parsed.attempts) ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.mistakes) ||
      !isRecord(parsed.practiceSettings)
    )
      throw new Error('旧数据不完整')
    const legacy =
      rawV2 !== null ? normalizeLocalDataV2(parsed) : migrateV1ToV2(parsed)
    if (!legacy) throw new Error('数据版本未知或格式损坏')
    const data = validateLocalDataV3(migrateV2ToV3(legacy))
    const saved = saveLocalData(data, storage)
    return {
      data,
      error: saved
        ? null
        : '旧数据已在内存中迁移，但保存失败。请重试或导出备份；原始数据仍保留。',
      locked: false,
    }
  } catch {
    return {
      data: createDefaultLocalData(),
      error:
        '无法读取本地数据。原始内容未被覆盖，请先下载原始数据，再恢复有效备份。',
      locked: true,
    }
  }
}

export function loadLocalData(storage: StorageLike = localStorage) {
  return loadStorageState(storage).data
}
export function saveLocalData(
  data: LocalDataV3,
  storage: StorageLike = localStorage,
) {
  try {
    storage.setItem(V3_STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function removeLocalData(storage: StorageLike = localStorage) {
  let removed = true
  for (const key of [V3_STORAGE_KEY, V2_STORAGE_KEY, V1_STORAGE_KEY]) {
    try {
      storage.removeItem(key)
    } catch {
      removed = false
    }
  }
  return removed
}
export function readRawStorage(storage: StorageLike = localStorage) {
  return Object.fromEntries(
    [V3_STORAGE_KEY, V2_STORAGE_KEY, V1_STORAGE_KEY].map((key) => [
      key,
      storage.getItem(key),
    ]),
  )
}
