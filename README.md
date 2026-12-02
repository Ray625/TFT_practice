## TFT聯盟戰棋模擬器

這是一個簡單的《聯盟戰棋》（TFT）模擬器，讓玩家體驗刷新商店、購買棋子及升星的機制。本專案專注於基本棋子管理與升級機制，不包含裝備與對戰系統。

### S19「稜鏡巡演」PBE

預設為 S19，包含 94 位棋子、47 個羈絆及 235 張本地圖片，並保留 S13、S14、S17 切換。棋子採官方繁中名稱，解鎖／羈絆說明為依 PBE 快照製作的專案翻譯；可用中英文搜尋。

點頁面右上方「S19 設定」，可向下滑出設定抽屜，再展開「解鎖與特殊規則設定」以手動確認解鎖、選擇索娜樂團及任務階級。抽屜預設收起，展開時覆蓋於頁面上方，不會推移棋盤；可點「收起設定」、按 Escape 或點遮罩關閉。7 費棋子從專用購買區取得；K/DA 依不重複棋子的最高星等計數，巴龍納什佔 2 人口。重置會清空解鎖與特殊設定。手機版的棋盤、備戰席與商店可左右滑動。

目前 S19 的 1～5 費機率及卡池沿用舊設定，7 費暫設每位 9 張，均明確標示為練習用，並非已查證的官方 S19 數值。等級 11 可手動選擇；戰鬥、裝備、資源收益、召喚物／分身與任務累積不自動模擬。

資料來自 TFT Ninja PBE build `19.1.0.6018196`（2026-11-23）；名稱另參考 Riot 官方繁中資料。完整來源、版本、圖片雜湊、參考圖差異與翻譯說明見 [S19 資料紀錄](docs/S19_DATA_NOTES.md)。

```sh
pnpm update:s19
# 從已保存的頁面與本地圖片重建，缺檔才連網：
pnpm update:s19 docs/s19-source-snapshot
pnpm test:data
pnpm test:logic
pnpm typecheck
pnpm run build
pnpm run lint
pnpm exec playwright install chromium
pnpm test:e2e
```

上游筆數、版本或必要欄位改變時，更新器會停止，須先審核；繁中翻譯也綁定已審核的 PBE build。原本的 `update:tft` 保留供舊賽季使用，S19 請使用 `update:s19`。

### 功能

商店系統：依據等級設定卡牌出現機率，玩家可刷新商店並購買及販賣角色。

升星機制：三張卡牌可合成，升級為更高星級的角色。

備戰席管理：確保棋子擺放位置正確，避免空間不足。

拖曳功能：還原遊戲內操作方式，可以透過拖曳卡牌購買、販賣、放置卡牌。

### 技術棧

React：前端框架，構建 UI。

Zustand：將狀態集中管理。

Tailwind CSS：使用簡潔且高效的 CSS 框架進行設計。

### 安裝與執行

clone此專案：
```
git clone https://github.com/Ray625/TFT_practice.git
```
進入專案資料夾：
```
cd TFT_practice
```
安裝套件：
```
npm install
```
啟動開發伺服器：
```
npm run dev
```

此專案目前為個人學習用途，但歡迎提出問題或建議改進方式！

### 部署到 GitHub Pages

網站網址為 `https://ray625.github.io/TFT_practice/`。原始碼保存在 `feature` 分支，建置產物由 `gh-pages` 套件發布到 `gh-pages` 分支根目錄。GitHub Pages 設定使用「Deploy from a branch → gh-pages → /（root）」。

```sh
# 1. 檢查功能，並將原始碼 commit 保存
pnpm test:data
pnpm test:logic
pnpm test:e2e
git push origin feature

# 2. 建置與發布（請用 npm，會自動執行 predeploy）
npm run deploy
```

`predeploy` 先執行 TypeScript 檢查，再由 Vite 產生新的 `dist/`；任一步失敗都不會發布。接著 `gh-pages -d dist --nojekyll` 將產物推到部署分支，GitHub Pages 再建立線上版本。Vite 的 `base` 固定為 `/TFT_practice/`，以符合網站子路徑。

此流程是本機手動發布；只推送 `feature` 不會自動部署。發布後需等待 GitHub Pages 建置完成，再確認線上標題、賽季、圖片及操作均為新版本。若需要回復舊版，從指定原始碼 commit 建置並重新部署即可。
