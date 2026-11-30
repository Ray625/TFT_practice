import { readFile } from "node:fs/promises"
import path from "node:path"
import { createHash } from "node:crypto"

const normalize = value => value.toLowerCase().replace(/[^a-z0-9]/g, "")

export async function applyS19Localization(units, traits, root, version) {
  const files = [
    { file: "docs/s19-localization/riot-champions-zh-tw.json", url: "https://ddragon.leagueoflegends.com/cdn/16.23.1/data/zh_TW/champion.json" },
    { file: "docs/s19-localization/riot-overview-zh-tw.html", url: "https://teamfighttactics.leagueoflegends.com/zh-tw/news/media/tft-set-19-prismatic-tour-overview/" },
    { file: "scripts/data/s19-zh-tw.json", url: null },
  ]
  const snapshots = await Promise.all(files.map(async item => {
    const buffer = await readFile(path.join(root, item.file))
    return { ...item, sha256: createHash("sha256").update(buffer).digest("hex"), text: buffer.toString("utf8") }
  }))
  const riot = JSON.parse(snapshots[0].text).data
  const overview = snapshots[1].text
  const translation = JSON.parse(snapshots[2].text)
  if (version !== translation.pbeBuild) throw Error(`Localization requires reviewed PBE build ${translation.pbeBuild}; received ${version}`)
  const headings = [...overview.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map(match => match[1].replace(/<[^>]+>/g, ""))
  for (const unit of Object.values(units)) {
    const slug = unit.sourceSlug
    const baseSlug = slug.startsWith("akali-") ? "akali" : slug
    const hero = Object.values(riot).find(hero => normalize(hero.id) === normalize(baseSlug))
    const name = translation.nameOverrides[slug] ?? hero?.name
    if (!name) throw Error(`Missing Traditional Chinese name for ${slug}`)
    if (!hero && !overview.includes(name)) throw Error(`Name ${name} has no official source`)
    unit.englishName = unit.englishName ?? unit.name
    unit.name = name + (slug === "akali-k-da" ? "（K/DA）" : slug === "akali-true-damage" ? "（True Damage）" : "")
    unit.nameOrigin = hero ? "riot-data-dragon" : "riot-s19-overview"
    if (unit.unlock) {
      if (!translation.unlocks[slug]) throw Error(`Missing translated unlock for ${slug}`)
      unit.unlock.englishDescription = unit.unlock.englishDescription ?? unit.unlock.description
      unit.unlock.description = translation.unlocks[slug]
      unit.unlock.translation = "project-zh-TW"
    }
  }
  for (const trait of Object.values(traits)) {
    const entry = translation.traits[trait.sourceId]
    if (!entry) throw Error(`Missing translated trait ${trait.id}`)
    trait.englishName = trait.englishName ?? trait.name
    trait.englishDesc = trait.englishDesc ?? trait.desc
    trait.name = entry[0]
    trait.desc = entry[1]
    trait.nameOrigin = headings.some(heading => heading.includes(trait.name)) ? "riot-s19-overview" : "project-zh-TW"
    trait.descriptionOrigin = "project-zh-TW-translation-of-pbe-snapshot"
    let quest = 0
    for (const effect of trait.effects) if (effect.requiresQuest) {
      const label = translation.questLabels[trait.sourceId]?.[quest++]
      if (!label) throw Error(`Missing quest label for ${trait.sourceId}`)
      effect.englishDescription = effect.englishDescription ?? effect.description
      effect.description = label
    }
  }
  return { locale: "zh-TW", names: "Riot Data Dragon / Riot S19 overview", descriptions: "Project translations of TFT Ninja PBE snapshot; not official localized game text",
    sources: snapshots.map(({ text: _text, ...source }) => source) }
}
