import { createHash } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"

export function inspectSource(payload, season) {
  const set = payload.sets?.[String(season)]
  const availableSets = Object.keys(payload.sets ?? {})
  if (!set) throw new Error(`Set ${season} unavailable; available sets: ${availableSets.join(", ")}`)
  if (!Array.isArray(set.champions) || !set.champions.length) {
    throw new Error(`Set ${season} has no champion data`)
  }
  if (!Array.isArray(set.traits) || !set.traits.length) {
    throw new Error(`Set ${season} has no trait data`)
  }
  return {
    availableSets,
    name: set.name,
    champions: set.champions.length,
    traits: set.traits.length,
    costs: [...new Set(set.champions.map(unit => unit.cost))].sort((a, b) => a - b),
  }
}

export async function checkSources({ season = "19", outputDir, fetcher = fetch } = {}) {
  const sources = ["pbe", "latest"].flatMap(branch =>
    ["zh_tw", "en_us"].map(locale => ({
      branch, locale,
      url: `https://raw.communitydragon.org/${branch}/cdragon/tft/${locale}.json`,
    })))
  const results = await Promise.all(sources.map(async source => {
    try {
      const response = await fetcher(source.url, { signal: AbortSignal.timeout(60000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const raw = await response.text()
      const payload = JSON.parse(raw)
      const metadata = {
        ...source,
        sha256: createHash("sha256").update(raw).digest("hex"),
        availableSets: Object.keys(payload.sets ?? {}),
      }
      try {
        const summary = inspectSource(payload, season)
        // Preserve exact source bytes only when the requested set exists.
        if (outputDir) {
          await mkdir(outputDir, { recursive: true })
          await writeFile(path.join(outputDir, `${source.branch}-${source.locale}.json`), raw)
        }
        return { ...metadata, ready: true, summary }
      } catch (error) {
        return { ...metadata, ready: false, error: error.message }
      }
    } catch (error) {
      return { ...source, ready: false, error: error.message }
    }
  }))
  const report = {
    season: `set${season}`, checkedAt: new Date().toISOString(),
    // Both languages are required on the same branch to avoid mixing patches.
    readyBranches: ["pbe", "latest"].filter(branch =>
      results.filter(result => result.branch === branch).every(result => result.ready)),
    sources: results,
  }
  if (outputDir) {
    await mkdir(outputDir, { recursive: true })
    await writeFile(path.join(outputDir, "source-report.json"), `${JSON.stringify(report, null, 2)}\n`)
  }
  return report
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [, , seasonArg = "set19", outputDir] = process.argv
  const season = seasonArg.replace(/^set/i, "")
  if (!/^\d+$/.test(season)) throw new Error("Expected a season such as set19")
  const report = await checkSources({ season, outputDir })
  console.log(JSON.stringify(report, null, 2))
  if (!report.readyBranches.length) process.exitCode = 1
}
