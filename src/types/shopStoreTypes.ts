export interface ChampionImage {
  full: string
}

export interface ChampionData {
  id: string
  name: string
  englishName?: string
  tier: number
  image: ChampionImage
  faceImage?: ChampionImage
  count: number
  trait: string[]
  range?: number
  role?: string | null
  star?: number
  isSummon?: boolean
  summonTraitId?: string
  summonBreakpoint?: number
  unlock?: { description: string; minLevel: number; englishDescription?: string } | null
  teamSlots?: number
  sourceSlug?: string
}

export interface ChampionJSON {
  data: {
    [key: string]: Omit<ChampionData, 'count'>
  }
}

export interface TraitData {
  type: string
  version: string
  data: {
    [key: string]: {
      id: string
      name: string
      image: {
        full: string
      }
      effects?: {
        minUnits: number
        maxUnits: number
        style: number
        requiresQuest?: boolean
        description?: string
      }[]
      countMode?: string
    }
  }
}

export type MatchesTuple = ["space" | "seat", number]
export type MatchesType = MatchesTuple[]

export type SeasonKey = "set13" | "set14" | "set17" | "set19"

type Updater<T> = T | ((prev: T) => T)

export interface ShopStore {
  level: number
  xp: number
  total: number | string
  season: string
  shopList: (ChampionData | null)[]
  banner: Record<string, ChampionData>
  isOutside: boolean
  dragTargetIndex: number | null
  isDragging: boolean
  lastTransitionBoardId?: string | null
  unlockedIds: string[]
  sonaBand: string
  questTiers: string[]
  setUnlockedIds: (ids: string[]) => void
  setSonaBand: (band: string) => void
  setQuestTiers: (tiers: string[]) => void
  buySpecialCard: (id: string) => void

  setLevel: (updater: Updater<number>) => void
  setTotal: (updater: Updater<number | string>) => void
  setSeason: (updater: SeasonKey) => void
  resetRun: (initialLevel: number, initialTotal: number) => void
  loadRandomTransitionBoard: () => void
  loadTransitionBoardById: (templateId: string) => void
  setIsOutside: (updater: boolean) => void
  setDragTargetIndex: (updater: number | null) => void
  setIsDragging: (updater: boolean) => void
  drawCard: () => void
  buyXp: () => void
  buyCard: (card: ChampionData, index: number) => void
  sellCard: (hoverCard: Record<string, any>) => void
  placeCard: (hoverCard: Record<string, any>) => void
  checkIsOutside: (x: number, y: number, rect: DOMRect) => void
  dropToSellCard: (hoverCard: Record<string, any> | null) => void
}
