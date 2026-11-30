import { ChampionData } from "../types/shopStoreTypes"

export const isUnlocked = (unit: Pick<ChampionData, "id" | "unlock">, unlockedIds: string[], level: number) =>
  !unit.unlock || (unlockedIds.includes(unit.id) && level >= unit.unlock.minLevel)
