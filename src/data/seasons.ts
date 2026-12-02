import champion13 from "../assets/tft-champion-set13.json"
import champion14 from "../assets/tft-champion-set14.json"
import champion17 from "../assets/tft-champion-set17.json"
import champion19 from "../assets/tft-champion-set19.json"
import trait13 from "../assets/tft-trait-set13.json"
import trait14 from "../assets/tft-trait-set14.json"
import trait17 from "../assets/tft-trait-set17.json"
import trait19 from "../assets/tft-trait-set19.json"
import desc17 from "../assets/tft-trait-desc-set17.json"
import desc19 from "../assets/tft-trait-desc-set19.json"
import { ChampionJSON, SeasonKey, TraitData } from "../types/shopStoreTypes"
import { formatTraitDescription } from "../utils/traitDescription"

export const champions: Record<SeasonKey, ChampionJSON> = {
  set13: champion13, set14: champion14, set17: champion17, set19: champion19,
}
export const traits: Record<SeasonKey, TraitData> = {
  set13: trait13, set14: trait14, set17: trait17, set19: trait19,
}
export const traitDescriptions: Partial<Record<SeasonKey, Record<string, {
  desc: string; effects: Parameters<typeof formatTraitDescription>[1]
}>>> = { set17: desc17.data, set19: desc19.data }

export const sonaBands = ["ionic-spark", "heartsteel", "k-da", "pentakill", "true-damage"]
const costNames: Record<number, string> = { 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 7: "seven" }
export const costName = (cost?: number) => costNames[cost ?? 0] ?? "one"
// S19 pool sizes are provisional practice values, explicitly approved by the user.
const poolSizes: Record<number, number> = { 1: 30, 2: 25, 3: 18, 4: 10, 5: 9, 6: 9, 7: 9 }
export const poolSize = (tier: number) => poolSizes[tier] ?? 0
