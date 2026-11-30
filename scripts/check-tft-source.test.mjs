import test from "node:test"
import assert from "node:assert/strict"
import { checkSources, inspectSource } from "./check-tft-source.mjs"

const set = { name: "Fixture", champions: [{ cost: 1 }, { cost: 7 }], traits: [{ apiName: "trait" }] }

test("missing requested season fails rather than treating another set as S19", () => {
  assert.throws(() => inspectSource({ sets: { 18: set } }, "19"), /Set 19 unavailable/)
})
test("empty units or traits fail readiness", () => {
  assert.throws(() => inspectSource({ sets: { 19: { ...set, champions: [] } } }, "19"), /no champion/)
  assert.throws(() => inspectSource({ sets: { 19: { ...set, traits: [] } } }, "19"), /no trait/)
})
test("summary preserves seven-cost units", () => {
  assert.deepEqual(inspectSource({ sets: { 19: set } }, "19").costs, [1, 7])
})
test("readiness requires both locales on one branch", async () => {
  const report = await checkSources({ fetcher: async url => new Response(JSON.stringify({
    sets: url.includes("pbe") && url.includes("zh_tw") ? { 19: set } : { 18: set },
  })) })
  assert.deepEqual(report.readyBranches, [])
  assert.equal(report.sources.filter(source => source.ready).length, 1)
  assert.match(report.sources[0].sha256, /^[a-f0-9]{64}$/)
})
test("HTTP failures are reported and do not enable a branch", async () => {
  const report = await checkSources({ fetcher: async () => new Response("missing", { status: 404 }) })
  assert.deepEqual(report.readyBranches, [])
  assert.ok(report.sources.every(source => source.error === "HTTP 404"))
})
test("matching locale data enables a branch without filtering by cost", async () => {
  const report = await checkSources({ fetcher: async () => new Response(JSON.stringify({ sets: { 19: set } })) })
  assert.deepEqual(report.readyBranches, ["pbe", "latest"])
  assert.equal(report.sources[0].summary.champions, 2)
})
test("network failures remain distinct from unavailable seasons", async () => {
  const report = await checkSources({ fetcher: async () => { throw new Error("offline") } })
  assert.ok(report.sources.every(source => source.error === "offline" && !source.availableSets))
})
