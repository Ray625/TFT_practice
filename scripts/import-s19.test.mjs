import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { parseRoster, parseTraits, validateAsset } from "./import-s19.mjs"
import { applyS19Localization } from "./localize-s19.mjs"

const json = async file => JSON.parse(await readFile(new URL(`../src/assets/${file}`, import.meta.url)))
test("snapshot retains the full roster, seven-costs and distinct Akalis", async () => {
  const units = parseRoster(await readFile("docs/s19-source-snapshot/units.html", "utf8"))
  assert.equal(units.length, 94)
  assert.equal(units.filter(unit => unit.unlock).length, 36)
  assert.equal(units.filter(unit => unit.tier === 7).length, 4)
  assert.equal(units.filter(unit => unit.name.startsWith("Akali")).length, 2)
  assert.ok(units.every(unit => unit.name && unit.trait.length && unit.role))
  const costs = Object.fromEntries([1, 2, 3, 4, 5, 7].map(tier => [tier, units.filter(unit => unit.tier === tier).length]))
  assert.deepEqual(costs, { 1: 15, 2: 18, 3: 16, 4: 22, 5: 19, 7: 4 })
})
test("trait parsing separates quest tiers from automatic count tiers", async () => {
  const traits = parseTraits(await readFile("docs/s19-source-snapshot/traits.html", "utf8"))
  assert.equal(Object.keys(traits).length, 47)
  assert.equal(traits["TFT19_k-da"].countMode, "stars")
  for (const slug of ["k-da", "ionic-spark", "heartsteel", "pentakill", "true-damage"]) {
    assert.ok(traits[`TFT19_${slug}`].effects.some(effect => effect.requiresQuest))
  }
  assert.equal(traits["TFT19_true-damage"].effects.filter(effect => !effect.requiresQuest).length, 2)
})
test("generated units reference complete traits and preserve source identities", async () => {
  const { data: units } = await json("tft-champion-set19.json")
  const { data: traits } = await json("tft-trait-set19.json")
  assert.equal(Object.keys(units).length, 94)
  for (const [id, unit] of Object.entries(units)) {
    assert.equal(id, unit.id)
    assert.equal(id, `TFT19_${unit.sourceId}`)
    assert.ok([1, 2, 3, 4, 5, 7].includes(unit.tier))
    assert.ok(Number.isInteger(unit.range) && unit.range > 0)
    for (const trait of unit.trait) assert.ok(traits[`TFT19_${trait}`], `${id}: ${trait}`)
  }
  assert.equal(units["TFT19_baron-nashor"].teamSlots, 2)
})
test("all source snapshots and 235 images match recorded hashes and formats", async () => {
  const manifest = await json("tft-source-set19.json")
  assert.equal(manifest.images, 235)
  assert.equal(manifest.sources.length, 96)
  for (const item of [...manifest.sources, ...manifest.assets]) {
    const buffer = await readFile(item.snapshot ?? item.file)
    assert.equal(createHash("sha256").update(buffer).digest("hex"), item.sha256, item.url)
    if (item.snapshot) assert.equal(buffer.toString("utf8").match(/build ([\d.]+)/)?.[1], manifest.version, item.url)
    if (item.file) {
      validateAsset(buffer, item.file.endsWith(".webp") ? ".webp" : ".svg")
      assert.equal(buffer.length, item.bytes)
    }
  }
})
test("error documents and incomplete source pages cannot be accepted", () => {
  assert.throws(() => parseRoster("<h1>404</h1>"), /Empty/)
  assert.throws(() => parseTraits("<h1>404</h1>"), /Empty/)
  assert.throws(() => validateAsset(Buffer.from("<h1>404</h1>"), ".webp"), /Invalid/)
  assert.throws(() => validateAsset(Buffer.from('<svg><script>alert(1)</script></svg>'), ".svg"), /Invalid/)
})
test("all 94 names and 36 unlocks have Traditional Chinese while retaining original text", async () => {
  const { data: units } = await json("tft-champion-set19.json")
  const roster = parseRoster(await readFile("docs/s19-source-snapshot/units.html", "utf8"))
  for (const unit of Object.values(units)) {
    assert.match(unit.name, /\p{Script=Han}/u)
    assert.equal(unit.englishName, roster.find(original => original.slug === unit.sourceSlug).name)
    if (unit.unlock) {
      assert.match(unit.unlock.description, /\p{Script=Han}/u)
      assert.ok(unit.unlock.englishDescription)
    }
  }
  assert.equal(units.TFT19_jinx.name, "吉茵珂絲")
  assert.equal(units.TFT19_sona.name, "索娜")
  assert.equal(units["TFT19_baron-nashor"].name, "巴龍納什")
  assert.match(units["TFT19_akali-true-damage"].unlock.description, /320/)
  assert.match(units["TFT19_mordekaiser"].unlock.description, /9/)
})
test("47 translated trait descriptions preserve their English original and source provenance", async () => {
  const { data: traits } = await json("tft-trait-set19.json")
  assert.ok(Object.values(traits).every(trait => /\p{Script=Han}/u.test(trait.desc) && trait.englishDesc))
  const manifest = await json("tft-source-set19.json")
  for (const item of manifest.localization.sources) {
    const buffer = await readFile(item.file)
    assert.equal(createHash("sha256").update(buffer).digest("hex"), item.sha256)
  }
  await assert.rejects(applyS19Localization({}, {}, process.cwd(), "new-unreviewed-build"), /requires reviewed PBE build/)
})
