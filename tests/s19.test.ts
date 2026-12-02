import test, { beforeEach } from "node:test"
import assert from "node:assert/strict"
import { useShopStore, rollShopCards } from "../src/store/shopStore"
import { useSiteStore } from "../src/store/siteStore"
import { champions, poolSize } from "../src/data/seasons"
import { getTraitRows } from "../src/utils/traits"
import { canDeploy, getDeployableUnitCount } from "../src/utils/boardUnits"
import type { ChampionData } from "../src/types/shopStoreTypes"

const shop = () => useShopStore.getState()
const site = () => useSiteStore.getState()
const unit = (slug: string, star = 1): ChampionData => ({ ...champions.set19.data[`TFT19_${slug}`], count: 9, star })
beforeEach(() => { shop().setSeason("set19"); shop().resetRun(10, 999) })
const conservation = () => {
  const state = shop()
  for (const card of Object.values(state.banner)) {
    const inShop = state.shopList.filter(item => item?.id === card.id).length
    const owned = site().playerSide[card.id]?.owned ?? 0
    assert.equal(card.count + inShop + owned, poolSize(card.tier), card.id)
  }
}

test("S19 initializes all units without mutating imported JSON", () => {
  assert.equal(Object.keys(shop().banner).length, 94)
  assert.equal((champions.set19.data["TFT19_elise"] as ChampionData).count, undefined)
  assert.deepEqual(shop().unlockedIds, [])
  assert.ok(shop().shopList.every(card => !card?.unlock && card?.tier !== 7))
  conservation()
})
test("rolls exclude locked units, seven-costs and exhausted or already three-star units", () => {
  const locked = unit("tibbers")
  for (const [banner, owned, unlocked] of [
    [{ [locked.id]: locked }, {}, []],
    [{ [locked.id]: { ...locked, count: 0 } }, {}, [locked.id]],
    [{ [locked.id]: locked }, { [locked.id]: { owned: 9 } }, [locked.id]],
    [{ TFT19_sona: unit("sona") }, {}, ["TFT19_sona"]],
  ] as const) {
    assert.deepEqual(rollShopCards(10, banner, owned, "set19", [...unlocked]).shop, Array(5).fill(null))
  }
  const result = rollShopCards(10, { [locked.id]: { ...locked, count: 2 } }, {}, "set19", [locked.id])
  assert.equal(result.shop.filter(Boolean).length, 2)
  assert.equal(result.banner[locked.id].count, 0)
})
test("normal purchases, rerolls and sales conserve finite card pools", () => {
  for (let round = 0; round < 8; round++) {
    shop().drawCard()
    const card = shop().shopList.find(Boolean)!
    shop().buyCard(card, shop().shopList.indexOf(card))
    conservation()
  }
  site().seat.forEach((card, index) => { if (card) shop().sellCard({ place: "seat", index, cardData: card }) })
  conservation()
})
test("insufficient gold and stale shop clicks do not grant free units", () => {
  const card = shop().shopList.find(Boolean)!
  const index = shop().shopList.indexOf(card)
  shop().setTotal(0)
  shop().buyCard(card, index)
  assert.equal(site().seat.filter(Boolean).length, 0)
  shop().setTotal(999)
  shop().buyCard(card, index)
  const gold = shop().total
  shop().buyCard(card, index)
  assert.equal(shop().total, gold)
  assert.equal(site().playerSide[card.id].owned, 1)
  conservation()
})
test("seven-cost purchase requires unlock, level and gold; nine copies merge and sell back", () => {
  shop().buySpecialCard("TFT19_sona")
  assert.equal(site().seat.filter(Boolean).length, 0)
  shop().setUnlockedIds(["TFT19_sona"])
  shop().setLevel(9)
  shop().buySpecialCard("TFT19_sona")
  assert.equal(site().seat.filter(Boolean).length, 0)
  shop().setLevel(10)
  for (let index = 0; index < 9; index++) shop().buySpecialCard("TFT19_sona")
  assert.equal(Number(shop().total), 999 - 63)
  const copies = site().seat.filter(Boolean)
  assert.equal(copies.length, 1)
  assert.equal(copies[0]?.star, 3)
  assert.equal(shop().banner.TFT19_sona.count, 0)
  conservation()
  shop().buySpecialCard("TFT19_sona")
  assert.equal(site().playerSide.TFT19_sona.owned, 9)
  shop().sellCard({ place: "seat", index: site().seat.findIndex(Boolean), cardData: copies[0] })
  assert.equal(shop().banner.TFT19_sona.count, 9)
  assert.equal(Number(shop().total), 999)
  conservation()
})
test("locking a unit releases its unbought shop copies and Akalis remain exclusive", () => {
  shop().setUnlockedIds(["TFT19_akali-k-da", "TFT19_akali-true-damage"])
  assert.deepEqual(shop().unlockedIds, ["TFT19_akali-true-damage"])
  const card = unit("tibbers")
  useShopStore.setState({ shopList: [card, null, null, null, null], banner: { [card.id]: { ...card, count: 8 } } })
  shop().setUnlockedIds([])
  assert.equal(shop().shopList[0], null)
  assert.equal(shop().banner[card.id].count, 9)
})
test("full bench rejects special purchases but permits a merge", () => {
  shop().setUnlockedIds(["TFT19_sona"])
  site().setSeat(Array.from({ length: 9 }, () => unit("elise")))
  shop().buySpecialCard("TFT19_sona")
  assert.equal(shop().banner.TFT19_sona.count, 9)
  const seats = site().seat.slice()
  seats[0] = unit("sona"); seats[1] = unit("sona")
  site().setSeat(seats)
  site().setPlayerSide({ TFT19_sona: { owned: 2 } })
  shop().buySpecialCard("TFT19_sona")
  assert.equal(site().seat[0]?.star, 2)
  assert.equal(site().seat[1], null)
})
test("K/DA counts strongest unique stars and Sona contributes only her selected band", () => {
  const board = [unit("lillia", 2), unit("lillia", 1), unit("neeko", 3), unit("sona", 2)]
  const rows = getTraitRows("set19", board, { sonaBand: "k-da" })
  assert.equal(rows.find(row => row.id === "TFT19_k-da")?.count, 7)
  assert.equal(getTraitRows("set19", board).find(row => row.id === "TFT19_k-da")?.count, 5)
  assert.equal(getTraitRows("set19", board.slice(0, 3), { sonaBand: "k-da" }).find(row => row.id === "TFT19_k-da")?.count, 5)
  assert.ok(!getTraitRows("set19", [unit("sona")], { sonaBand: "invalid" }).some(row => row.id === "TFT19_invalid"))
})
test("quest tiers never auto-activate just from reaching a numeric threshold", () => {
  const board = ["kennen", "qiyana", "ekko", "senna", "yasuo"].map(slug => unit(slug))
  const normal = getTraitRows("set19", board).find(row => row.id === "TFT19_true-damage")!
  assert.equal(normal.activeEffect?.requiresQuest, false)
  const manual = getTraitRows("set19", board, { questTiers: ["TFT19_true-damage:3"] }).find(row => row.id === "TFT19_true-damage")!
  assert.equal(manual.activeEffect?.requiresQuest, true)
  assert.equal(getTraitRows("set19", board.slice(0, 1), { questTiers: ["TFT19_true-damage:3"] })[0].activeEffect, null)
})
test("Baron uses two team slots for placement, including swaps", () => {
  assert.equal(getDeployableUnitCount([unit("baron-nashor"), unit("elise")]), 3)
  assert.equal(canDeploy([unit("elise")], unit("baron-nashor"), 2), false)
  shop().setLevel(2)
  site().setSpace([unit("elise"), ...Array(27).fill(null)])
  site().setSeat([unit("baron-nashor"), ...Array(8).fill(null)])
  shop().placeCard({ place: "seat", index: 0, cardData: site().seat[0] })
  assert.equal(site().seat[0]?.id, "TFT19_baron-nashor")
  shop().setLevel(3)
  shop().placeCard({ place: "seat", index: 0, cardData: site().seat[0] })
  assert.equal(site().seat[0], null)
  assert.equal(getDeployableUnitCount(site().space), 3)
})
test("native drag swaps enforce population in both directions", () => {
  shop().setLevel(2)
  const drag = (startPlace: string, startIndex: number, endPlace: string, endIndex: number) => {
    const item = startPlace === "seat" ? site().seat[startIndex] : site().space[startIndex]
    const event = { dataTransfer: { getData: () => JSON.stringify({ startPlace, startIndex, item }) } }
    site().drop(event as unknown as Parameters<ReturnType<typeof useSiteStore.getState>["drop"]>[0], endIndex, endPlace)
  }
  site().setSpace([unit("elise"), unit("gnar"), ...Array(26).fill(null)])
  site().setSeat([unit("baron-nashor"), ...Array(8).fill(null)])
  drag("seat", 0, "space", 0)
  assert.equal(site().space[0]?.id, "TFT19_elise")
  drag("space", 0, "seat", 0)
  assert.equal(site().space[0]?.id, "TFT19_elise")
  shop().setLevel(3)
  drag("seat", 0, "space", 0)
  assert.equal(site().space[0]?.id, "TFT19_baron-nashor")
  assert.equal(site().seat[0]?.id, "TFT19_elise")
})
test("reset and season changes clear S19 settings and restore the entire pool", () => {
  shop().setUnlockedIds(["TFT19_sona"])
  shop().setSonaBand("k-da")
  shop().setQuestTiers(["TFT19_k-da:6"])
  shop().buySpecialCard("TFT19_sona")
  shop().resetRun(11, 80)
  assert.equal(shop().level, 11)
  assert.equal(shop().sonaBand, "")
  assert.deepEqual(shop().questTiers, [])
  assert.deepEqual(shop().unlockedIds, [])
  assert.ok(site().seat.every(card => card === null))
  conservation()
  shop().setSeason("set17")
  assert.ok(Object.keys(shop().banner).every(id => id.startsWith("TFT17_")))
  shop().loadRandomTransitionBoard()
  assert.ok(site().space.some(Boolean))
  shop().setSeason("set13")
  assert.equal(shop().banner.TFT13_Viktor.count, 9)
  assert.equal(shop().banner.TFT13_MissMage.count, 9)
  assert.equal(shop().banner.TFT13_Warwick.count, 9)
  shop().setSeason("set19")
  shop().loadRandomTransitionBoard()
  assert.ok(site().space.every(card => card === null))
})
