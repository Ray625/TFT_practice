import { useRef, useState } from "react"
import { champions, traits, sonaBands } from "../data/seasons"
import source from "../assets/tft-source-set19.json"
import { useShopStore } from "../store/shopStore"
import { useSiteStore } from "../store/siteStore"
import { isUnlocked } from "../utils/s19Rules"

const units = Object.values(champions.set19.data)
const unlocks = units.filter(unit => unit.unlock)
const specialUnits = units.filter(unit => unit.tier === 7)
const questTraits = Object.values(traits.set19.data).filter(trait => trait.effects?.some(effect => effect.requiresQuest))

export default function S19Controls() {
  const season = useShopStore(state => state.season)
  return season === "set19" ? <S19Drawer /> : null
}

function S19Drawer() {
  const { level, total, unlockedIds, setUnlockedIds, sonaBand, setSonaBand, questTiers, setQuestTiers, buySpecialCard, banner } = useShopStore()
  const { playerSide, seat } = useSiteStore()
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const close = () => setIsClosing(true)

  return <>
    <button type="button" className="s19-drawer-toggle" aria-expanded={isOpen} aria-controls="s19-settings-drawer"
      aria-haspopup="dialog" onClick={() => { drawer.current?.showModal(); setIsOpen(true) }}>
      S19 設定 <span aria-hidden="true">⌄</span>
    </button>
    <dialog id="s19-settings-drawer" ref={drawer} className={`s19-drawer${isClosing ? " is-closing" : ""}`}
      aria-labelledby="s19-settings-title"
      onCancel={event => { event.preventDefault(); close() }}
      onClose={() => { setIsOpen(false); setIsClosing(false) }}
      onAnimationEnd={event => { if (event.target === event.currentTarget && isClosing) drawer.current?.close() }}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const box = event.currentTarget.getBoundingClientRect()
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close()
      }}>
    <div className="s19-drawer-heading">
      <h2 id="s19-settings-title">S19 練習設定</h2>
      <button type="button" className="practice-button" onClick={close}>收起設定 <span aria-hidden="true">⌃</span></button>
    </div>
    <section className="s19-controls">
    <p className="text-sm"><strong>第 19 賽季 · 稜鏡巡演 · PBE</strong> · TFT Ninja {source.version}</p>
    <p className="text-xs opacity-80 mt-1">練習用機率／卡池：1～5 費沿用舊設定，非 S19 官方數值。7 費由下方購買；等級 11 可手動調整。任務及戰鬥收益不自動判定。</p>
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold">解鎖與特殊規則設定（已勾選 {unlockedIds.length}/{unlocks.length}）</summary>
      <div className="flex flex-wrap items-center gap-3 my-3">
        <button type="button" className="practice-button" onClick={() => setUnlockedIds(unlocks.map(unit => unit.id))}>全部解鎖</button>
        <button type="button" className="practice-button" onClick={() => setUnlockedIds([])}>全部鎖定</button>
        <label className="text-sm">搜尋棋子 <input className="practice-input" value={query} onChange={event => setQuery(event.target.value)} /></label>
      </div>
      <p className="text-xs opacity-80 mb-2">勾選代表手動確認任務；仍需達到最低等級。兩種 Akali 互斥，最後勾選者生效；已購買的棋子保留至重置。</p>
      <p className="text-xs opacity-80 mb-2">棋子名稱採官方繁中；解鎖與羈絆說明為本專案依 PBE 資料翻譯，非官方完整遊戲譯文。</p>
      <div className="unlock-grid">
        {unlocks.filter(unit => `${unit.name} ${unit.englishName}`.toLowerCase().includes(query.toLowerCase())).map(unit => <label key={unit.id} className="unlock-row">
          <input type="checkbox" checked={unlockedIds.includes(unit.id)} onChange={event => setUnlockedIds(event.target.checked ? [...unlockedIds, unit.id] : unlockedIds.filter(id => id !== unit.id))} />
          <img src={`img/face/set19/${unit.faceImage?.full}`} alt="" width="36" height="36" />
          <span><strong>{unit.name}</strong> · {unit.tier} 金 · 等級 {unit.unlock!.minLevel}+<small className="block opacity-70">{unit.englishName}</small><small className="block opacity-80">{unit.unlock!.description}</small></span>
        </label>)}
      </div>
      <div className="flex flex-wrap gap-4 my-4">
        <label>索娜樂團 <select className="practice-input" value={sonaBand} onChange={event => setSonaBand(event.target.value)}>
          <option value="">尚未選擇</option>
          {sonaBands.map(band => <option key={band} value={band}>{traits.set19.data[`TFT19_${band}`].name}</option>)}
        </select><small className="block opacity-80">僅索娜在棋盤時生效</small></label>
        {questTraits.map(trait => <label key={trait.id}>{trait.name} 任務
          <select className="practice-input" value={questTiers.find(key => key.startsWith(`${trait.id}:`)) ?? ""}
            onChange={event => setQuestTiers([...questTiers.filter(key => !key.startsWith(`${trait.id}:`)), ...(event.target.value ? [event.target.value] : [])])}>
            <option value="">未完成</option>
            {trait.effects!.map((effect, index) => effect.requiresQuest && <option key={index} value={`${trait.id}:${index}`}>{effect.minUnits} · {effect.description}</option>)}
          </select>
        </label>)}
      </div>
    </details>
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold">7 費棋子購買區</summary>
      <p className="text-xs opacity-80 my-2">需手動解鎖、達到最低等級及持有 7 金。每張暫設 9 張練習卡池，購買／出售會扣除／歸還；不出現在普通隨機商店。</p>
      <div className="special-grid">
        {specialUnits.map(unit => {
          const unlocked = isUnlocked(unit, unlockedIds, level)
          const owned = playerSide[unit.id]?.owned ?? 0
          const canMerge = [2, 5, 8].includes(owned)
          const disabled = !unlocked || Number(total) < 7 || (banner[unit.id]?.count ?? 0) <= 0 || owned >= 9 || (seat.every(Boolean) && !canMerge)
          return <div key={unit.id} className="special-card">
            <img src={`img/champion/set19/${unit.image.full}`} alt={unit.name} />
            <strong>{unit.name}</strong><small>{unit.englishName} · 等級 {unit.unlock?.minLevel}+ · 剩餘 {banner[unit.id]?.count ?? 0} 張</small>
            <button type="button" className="practice-button" disabled={disabled} onClick={() => buySpecialCard(unit.id)} aria-label={`購買 ${unit.name}（7 金）`}>{unlocked ? "購買 · 7 金" : "未解鎖或等級不足"}</button>
          </div>
        })}
      </div>
    </details>
    </section>
    </dialog>
  </>
}
