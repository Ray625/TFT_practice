# S19 PBE 資料紀錄

本次使用者已同意改用 [TFT Ninja 棋子表](https://tft.ninja/sets/19/units)與[羈絆表](https://tft.ninja/sets/19/traits)。來源自述為 2026-11-23 PBE build `19.1.0.6018196`，頁面更新日為 11/24。這是第三方資料，並非本專案直接從 Riot 遊戲檔案產生。

CommunityDragon 的 `pbe/latest` 繁中與英文資料在本次檢查均沒有 S19；詳見 `s19-source-audit/source-report.json`。

## 匯入內容

- 94 個可購買棋子：1 費 15、2 費 18、3 費 16、4 費 22、5 費 19、7 費 4。
- 36 個有解鎖條件的棋子；47 個羈絆；235 張本地素材（94 商店圖、94 頭像、47 SVG 羈絆圖）。
- 96 份原始 HTML 快照存於 `s19-source-snapshot/`；每份快照及素材的 URL、SHA-256 與圖片大小存於 `src/assets/tft-source-set19.json`。
- 本地 ID 為 `TFT19_` 加上來源 slug，不宣稱為 Riot API name；來源 slug 與可取得的 Explorer ID 分別保存。兩種 Akali 不會合併。
- 召喚物／分身／樂器不在此 94 個商店棋子中。Rock Idol 與 Rakan 分身相關效果顯示說明，不自動產生戰鬥單位。

## 四張參考圖的用途與差異

圖 1、2（11/20）為同一份羈絆總表的不同排版，可核對棋子費用、羈絆、定位與特殊計數；圖 3（11/21）提供資源收益說明；圖 4（11/21）提供 32 個解鎖棋子條件。它們仍是有用的交叉檢查資料，但不與 11/23 的 PBE 數值混用。

| 項目 | 參考圖 | 本次採用的來源頁 |
| --- | --- | --- |
| 解鎖棋子數 | 32 | 36；新增 Nasus、Renata Glasc、Galio、Syndra 的解鎖標記 |
| True Damage Akali 解鎖 | 350 Bling | 320 Bling |
| Mordekaiser 解鎖 | 10 Pentakill 星級 | 9 Pentakill 星級 |
| Vayne 解鎖 | 啟用 Rock 出戰 3 場 | 5 個 Rock 或 Trickshot 獨特星級，等級 7 |
| Alistar 的 Country 門檻 | 500 額外生命 | 450 額外生命 |
| Heartsteel 7 | 額外 150% | 額外 120% |
| Ionic Spark 5 / 7 | 250 / 550 生命 | 225 / 400 生命 |
| K/DA 7 | 60% 攻速 | 45% 攻速 |
| K/DA 15 | 12% 最大生命傷害 | 10% 最大生命傷害 |

以上為已辨識的主要差異，完整數值以保存的來源快照與羈絆說明 JSON 為準。有些解鎖條件來源只寫「所需數量」，本專案保留原文，不猜測缺少的數字。

來源的羈絆表把 True Damage A/B 面與任務階級分成多列；匯入器將相同的一般門檻合併，任務階級保留為需手動確認，避免放上 5 個棋子就誤判為任務完成。羈絆顏色依本專案 UI 門檻樣式呈現，並非從原始遊戲檔案取得。

## 經確認的暫行練習規則

使用者同意：S19 的 1～5 費商店機率及卡池張數沿用本專案既有設定，明確標示為練習用，並非已查證的 S19 官方數值。7 費棋子手動解鎖後從專用購買區取得，不加入普通商店隨機抽取。等級 11 由手動選擇練習，不宣稱已實作 Gu Feng 升級任務。

本專案不模擬戰鬥、裝備、資源收益、傷害／擊殺／回合累積或任務自動追蹤；解鎖由使用者手動確認。Sona 的選團、K/DA 的星級計數與 Baron 的雙人口屬於練習棋盤所需規則，另行接入。

## 更新及驗證

### 繁體中文

使用者後續詢問中文名稱，本次已補上全部 94 位棋子的官方繁中名稱，保留 `englishName` 及英文原始解鎖條件。一般英雄名稱取自 Riot Data Dragon `16.23.1` 繁中英雄資料，戰棋專屬單位取自 [Riot S19 繁中總覽](https://teamfighttactics.leagueoflegends.com/zh-tw/news/media/tft-set-19-prismatic-tour-overview/)。兩份官方快照保存在 `s19-localization/`；名稱資料的版本與戰棋平衡數值來源版本分開記錄。

36 份解鎖說明、47 份羈絆說明及任務選項已翻成繁中；這些是本專案依選定 PBE 快照製作的翻譯，不宣稱為官方完整遊戲譯文。官方總覽有列出的樂團名稱沿用官方用語；未列出的職業／獨有特性使用專案暫譯。Ionic Spark、K/DA、ILLBEATS、True Damage 等官方保留英文的樂團名稱也保留英文。

來源較新的數值不被官方較早預告覆蓋，例如 True Damage 阿卡莉仍需 320 閃光，魔鬥凱薩仍需 9 星等。中英文名稱都能搜尋。翻譯檔為 `scripts/data/s19-zh-tw.json`，並記錄於來源清單；來源 build 改變時工具會停止，須先審核及更新翻譯，避免沿用舊數值。

```sh
pnpm update:s19
# 使用已保存的頁面與雜湊一致的本地素材重建；缺檔時仍需網路：
pnpm update:s19 docs/s19-source-snapshot
pnpm test:data
pnpm typecheck
pnpm run build
```

匯入先寫入系統暫存目錄；所有頁面、引用與圖片格式驗證通過後才複製到專案。若上游棋子數或羈絆數改變，工具會停止，需先審核新資料。頁面識別與圖片 URL 改變時同樣不可靜默略過。
