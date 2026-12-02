import { createHash } from "node:crypto"
import { mkdir, writeFile, readFile, cp, mkdtemp } from "node:fs/promises"
import path from "node:path"
import os from "node:os"
import { pathToFileURL } from "node:url"
import { applyS19Localization } from "./localize-s19.mjs"

const origin = "https://tft.ninja"
const digest = buffer => createHash("sha256").update(buffer).digest("hex")
export const text = html => html.replace(/<[^>]*>/g, " ")
  .replace(/&#x([a-f\d]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&(amp|lt|gt|quot|apos|nbsp|mdash|middot);/g, (_, name) =>
    ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", middot: "·" })[name])
  .replace(/\s+/g, " ").trim()
const required = (value, label) => { if (!value) throw Error(`Missing ${label}`); return value }

export function parseRoster(html) {
  const units = []
  for (const section of html.matchAll(/<section class="set-roster-section set-cost-(\d+)"[^>]*>([\s\S]*?)<\/section>/g)) {
    for (const row of section[2].matchAll(/<tr id="([\w-]+)" class="set-card"[^>]*>([\s\S]*?)<\/tr>/g)) {
      const [ , slug, body] = row
      const nameHtml = required(body.match(/<th[^>]*>([\s\S]*?)<\/th>/)?.[1], `${slug} name`)
        .replace(/<span class="set-lock">[\s\S]*?<\/svg>[\s\S]*?<\/span><\/span>/g, "")
        .replace(/<span class="visually-hidden">[\s\S]*?<\/span>/g, "")
      const unlockHtml = required(body.match(/<td[^>]*data-label="Unlock">([\s\S]*?)<\/td>/)?.[1], `${slug} unlock`)
      const locked = !body.includes("set-roster-unlock--none")
      units.push({
        slug, name: text(nameHtml), tier: Number(section[1]),
        trait: [...body.matchAll(/href="\/sets\/19\/traits\/([\w-]+)"/g)].map(match => match[1]),
        role: text(required(body.match(/<td data-label="Role">([\s\S]*?)<\/td>/)?.[1], `${slug} role`)),
        unlock: locked ? { description: text(unlockHtml).replace(/^Unlock\s*/, ""),
          minLevel: Number(text(unlockHtml).match(/Level\s*(\d+)/)?.[1] ?? 1) } : null,
      })
    }
  }
  if (!units.length || new Set(units.map(unit => unit.slug)).size !== units.length) throw Error("Empty or duplicate roster")
  return units
}

export function parseTraits(html) {
  const traits = {}
  for (const section of html.matchAll(/<section class="set-trait set-card" id="([\w-]+)"[^>]*>([\s\S]*?)<\/section>/g)) {
    const [, slug, body] = section
    const description = required(body.match(/<div class="set-trait-text">([\s\S]*?)<\/div>/)?.[1], `${slug} text`)
    const rows = [...description.matchAll(/<li><span class="set-bp-chip">([\s\S]*?)<\/span><span class="set-trait-row-text">([\s\S]*?)<\/span><\/li>/g)]
    let effects = rows.map((row, index) => ({
      minUnits: Number(required(text(row[1]).match(/\d+/)?.[0], `${slug} breakpoint`)),
      maxUnits: 999, style: rows.length === 1 ? 3 : index === rows.length - 1 ? 3 : index === 0 ? 1 : 2,
      description: text(row[2]),
      // Quests are explicitly manual even when the source labels only a numeric tier.
      requiresQuest: /quest/i.test(text(row[1])) ||
        (slug === "pentakill" && index === 3) ||
        (slug === "true-damage" && index === 2) ||
        (slug === "k-da" && Number(text(row[1])) === 21) ||
        (slug === "ionic-spark" && Number(text(row[1])) === 10),
    }))
    // The page renders True Damage's A/B sides as separate rows, not separate tiers.
    effects = effects.filter(effect => !effect.requiresQuest).reduce((unique, effect) => {
      const previous = unique.find(item => item.minUnits === effect.minUnits)
      if (previous) previous.description += ` / ${effect.description}`
      else unique.push(effect)
      return unique
    }, []).concat(effects.filter(effect => effect.requiresQuest))
    if (["heartsteel", "pentakill", "true-damage"].includes(slug)) {
      const prism = text(description).match(/Prismatic: ([\s\S]*?)(?:B-Side:|Sett:|$)/)?.[1]
      if (prism) effects.push({ minUnits: slug === "true-damage" ? 5 : 7, maxUnits: 999,
        style: 4, requiresQuest: true, description: prism.trim() })
    }
    effects.forEach(effect => { if (effect.requiresQuest) effect.style = 4 })
    if (!effects.length) throw Error(`No parsed breakpoints for ${slug}`)
    if (traits[`TFT19_${slug}`]) throw Error(`Duplicate trait ${slug}`)
    traits[`TFT19_${slug}`] = {
      id: `TFT19_${slug}`, name: text(required(body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1], `${slug} name`)),
      sourceId: slug, image: { full: `${slug}.svg` }, effects,
      countMode: slug === "k-da" ? "stars" : "units",
      desc: text(description.replace(/<\/p>/g, "\n").replace(/<\/li>/g, "\n")),
    }
  }
  if (!Object.keys(traits).length) throw Error("Empty traits")
  return traits
}

export function validateAsset(buffer, extension) {
  if (extension === ".webp") {
    if (buffer.length < 20 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") {
      throw Error("Invalid WebP image")
    }
  } else if (extension === ".svg") {
    const svg = buffer.toString("utf8")
    if (!/<svg\b/.test(svg) || !/<\/svg>/.test(svg) || /<script|<foreignObject|onload=|href\s*=\s*["']https?:/i.test(svg)) {
      throw Error("Invalid or externally dependent SVG")
    }
  } else throw Error(`Unsupported image ${extension}`)
}

async function parallel(items, action, concurrency = 4) {
  let index = 0
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) await action(items[index++])
  }))
}

export async function importS19({ snapshotDir, root = process.cwd(), fetcher = fetch } = {}) {
  const stage = await mkdtemp(path.join(os.tmpdir(), "tft-s19-"))
  console.log(`Staging S19 import in ${stage}`)
  const snapshots = path.join(stage, "docs/s19-source-snapshot")
  const assets = []
  const sources = []
  const get = async url => {
    let lastError
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetcher(url, { signal: AbortSignal.timeout(30000) })
        if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
        return Buffer.from(await response.arrayBuffer())
      } catch (error) { lastError = error }
    }
    throw lastError
  }
  const source = async (slug, url) => {
    let buffer
    if (snapshotDir) {
      try { buffer = await readFile(path.join(snapshotDir, `${slug}.html`)) }
      catch (error) { if (error.code !== "ENOENT") throw error }
    }
    buffer ??= await get(url)
    await mkdir(snapshots, { recursive: true })
    await writeFile(path.join(snapshots, `${slug}.html`), buffer)
    sources.push({ url, snapshot: `docs/s19-source-snapshot/${slug}.html`, sha256: digest(buffer) })
    return buffer.toString("utf8")
  }
  const rosterHtml = await source("units", `${origin}/sets/19/units`)
  const traitHtml = await source("traits", `${origin}/sets/19/traits`)
  const version = required(text(rosterHtml).match(/build ([\d.]+)/)?.[1], "source build")
  if (text(traitHtml).match(/build ([\d.]+)/)?.[1] !== version) throw Error("Trait and roster builds do not match")
  const units = parseRoster(rosterHtml)
  const traits = parseTraits(traitHtml)
  // These are reviewed snapshot expectations; upstream changes require a new audit.
  if (units.length !== 94 || Object.keys(traits).length !== 47) throw Error(`Unexpected roster: ${units.length} units, ${Object.keys(traits).length} traits`)
  const data = {}
  await parallel(units, async unit => {
    const html = await source(unit.slug, `${origin}/sets/19/units/${unit.slug}`)
    if (text(html).match(/build ([\d.]+)/)?.[1] !== version) throw Error(`${unit.slug}: source build mismatch`)
    const sourceApiId = html.match(/href="\/explorer\/uPBE\.([^"?]+)"/)?.[1] ?? null
    const range = Number(required(html.match(/<dd title="Range"><img[^>]*>(\d+)<\/dd>/)?.[1], `${unit.slug} range`))
    const fullId = `TFT19_${unit.slug}` // Local namespaced slug; never advertised as a Riot API name.
    for (const trait of unit.trait) if (!traits[`TFT19_${trait}`]) throw Error(`Missing trait ${trait}`)
    const splash = required(html.match(/<img src="(\/img\/sets\/19\/splash\/[^".]+\.webp)"/)?.[1], `${unit.slug} splash`)
    data[fullId] = { id: fullId, sourceId: unit.slug, sourceApiId, sourceSlug: unit.slug, name: unit.name, tier: unit.tier,
      range, role: unit.role, image: { full: `${unit.slug}.webp` }, faceImage: { full: `${unit.slug}.webp` },
      trait: unit.trait, unlock: unit.unlock, teamSlots: unit.slug === "baron-nashor" ? 2 : 1,
      unitType: "champion", sourceUrl: `${origin}/sets/19/units/${unit.slug}` }
    assets.push({ url: `${origin}${splash}`, file: `public/img/champion/set19/${unit.slug}.webp` },
      { url: `${origin}/img/sets/19/champions/${unit.slug}.webp`, file: `public/img/face/set19/${unit.slug}.webp` })
  })
  for (const trait of Object.values(traits)) assets.push({ url: `${origin}/img/sets/19/traits/${trait.sourceId}.svg`, file: `public/img/trait/set19/${trait.image.full}` })
  const assetManifest = []
  let previousAssets = []
  try { previousAssets = JSON.parse(await readFile(path.join(root, "src/assets/tft-source-set19.json"), "utf8")).assets }
  catch (error) { if (error.code !== "ENOENT") throw error }
  await parallel(assets, async asset => {
    let buffer
    const previous = previousAssets.find(item => item.url === asset.url && item.file === asset.file)
    if (snapshotDir && previous) {
      try {
        const cached = await readFile(path.join(root, asset.file))
        if (digest(cached) === previous.sha256) buffer = cached
      } catch (error) { if (error.code !== "ENOENT") throw error }
    }
    buffer ??= await get(asset.url)
    validateAsset(buffer, path.extname(asset.file))
    await mkdir(path.dirname(path.join(stage, asset.file)), { recursive: true })
    await writeFile(path.join(stage, asset.file), buffer)
    assetManifest.push({ ...asset, sha256: digest(buffer), bytes: buffer.length })
  }, 6)
  const localization = await applyS19Localization(data, traits, root, version)
  const metadata = { provider: "TFT Ninja", locale: "zh-TW", localization, version, importedAt: new Date().toISOString(),
    idConvention: "TFT19_ + source slug (local ID, not Riot API name)",
    champions: units.length, traits: Object.keys(traits).length, images: assets.length,
    locked: units.filter(unit => unit.unlock).length,
    sources: sources.sort((a, b) => a.url.localeCompare(b.url)),
    assets: assetManifest.sort((a, b) => a.file.localeCompare(b.file)) }
  const outputs = {
    "tft-champion-set19.json": { data: Object.fromEntries(Object.entries(data).sort((a, b) => a[1].tier - b[1].tier || a[0].localeCompare(b[0]))) },
    "tft-trait-set19.json": { type: "tft-trait", version, data: traits },
    "tft-trait-desc-set19.json": { data: Object.fromEntries(Object.entries(traits).map(([id, trait]) => [id, { name: trait.name, desc: trait.desc, effects: trait.effects }])) },
    "tft-source-set19.json": metadata,
  }
  await mkdir(path.join(stage, "src/assets"), { recursive: true })
  for (const [name, payload] of Object.entries(outputs)) await writeFile(path.join(stage, "src/assets", name), `${JSON.stringify(payload, null, 2)}\n`)
  // Nothing in the workspace changes until every page, mapping and image validates.
  for (const relative of ["docs/s19-source-snapshot", "public/img/champion/set19", "public/img/face/set19", "public/img/trait/set19", "src/assets"]) {
    await mkdir(path.join(root, relative), { recursive: true })
    await cp(path.join(stage, relative), path.join(root, relative), { recursive: true })
  }
  console.log(`Imported ${units.length} champions, ${Object.keys(traits).length} traits, ${assets.length} images; ${metadata.locked} unlocks; build ${version}`)
  return metadata
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await importS19({ snapshotDir: process.argv[2] })
}
