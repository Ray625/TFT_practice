import { test, expect } from "@playwright/test"
import { readFileSync } from "node:fs"
import type { Page } from "@playwright/test"
const source = JSON.parse(readFileSync(new URL("../../src/assets/tft-source-set19.json", import.meta.url), "utf8")) as { assets: { file: string }[] }
const errors = new WeakMap<Page, string[]>()

test.beforeEach(async ({ page }) => {
  errors.set(page, [])
  page.on("pageerror", error => errors.get(page)!.push(error.message))
  await page.goto("./")
})
test.afterEach(async ({ page }) => { expect(errors.get(page)).toEqual([]) })
const openSettings = async (page: Page) => {
  await page.getByRole("button", { name: "S19 設定", exact: true }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
}
const closeSettings = async (page: Page) => {
  await page.getByRole("button", { name: "收起設定", exact: true }).click()
  await expect(page.getByRole("dialog")).not.toBeVisible()
}

test("default S19 renders and all 235 local images decode", async ({ page }) => {
  await expect(page.getByLabel("賽季", { exact: true })).toHaveValue("set19")
  await expect(page.getByRole("dialog")).not.toBeVisible()
  await openSettings(page)
  await expect(page.getByText("練習用機率／卡池", { exact: false })).toBeVisible()
  const failures = await page.evaluate(async paths => {
    return (await Promise.all(paths.map(async path => {
      const img = new Image()
      img.src = path.replace(/^public\//, "")
      try { await img.decode(); return img.naturalWidth > 0 && img.naturalHeight > 0 ? null : path }
      catch { return path }
    }))).filter(Boolean)
  }, source.assets.map(asset => asset.file))
  expect(failures).toEqual([])
})

test("unlock, buy seven-cost copies, merge and deploy Sona", async ({ page }) => {
  await page.getByLabel("初始等級").fill("10")
  await page.getByLabel("初始金額").fill("100")
  await page.getByRole("button", { name: "重置版面 (Shift+R)", exact: true }).click()
  await openSettings(page)
  await page.getByText("解鎖與特殊規則設定", { exact: false }).click()
  await page.getByRole("checkbox", { name: /^索娜/ }).check()
  await page.getByLabel("索娜樂團", { exact: false }).selectOption("k-da")
  await page.getByText("7 費棋子購買區", { exact: true }).click()
  const buy = page.getByRole("button", { name: "購買 索娜（7 金）", exact: true })
  await expect(buy).toBeEnabled()
  for (let count = 0; count < 3; count++) await buy.click()
  await closeSettings(page)
  const seat = page.getByLabel("備戰席 索娜", { exact: true })
  await expect(seat).toHaveCount(1)
  await seat.hover()
  await page.keyboard.press("w")
  await expect(page.getByLabel("備戰席 索娜", { exact: true })).toHaveCount(0)
  await expect(page.locator('[data-testid^="space-"]').filter({ hasText: "索娜" })).toHaveCount(1)
  await expect(page.getByText("K/DA", { exact: true }).last()).toBeVisible()
})

test("normal shop purchase and sale, empty gold rejection, reset", async ({ page }) => {
  await page.getByLabel("初始金額").fill("100")
  await page.getByRole("button", { name: "重置版面 (Shift+R)", exact: true }).click()
  const card = page.getByTestId("shop-card").first()
  const name = (await card.getAttribute("aria-label"))!.match(/^購買 (.*)（/)![1]
  await card.click()
  const bench = page.getByLabel(`備戰席 ${name}`, { exact: true })
  await expect(bench).toHaveCount(1)
  await bench.hover()
  await page.keyboard.press("e")
  await expect(bench).toHaveCount(0)
  await page.getByLabel("初始金額").fill("0")
  await page.getByRole("button", { name: "重置版面 (Shift+R)", exact: true }).click()
  await page.getByTestId("shop-card").first().click()
  await expect(page.locator('[aria-label^="備戰席 "]')).toHaveCount(0)
})

test("season switching keeps old seasons usable and hides S17 boards in S19", async ({ page }) => {
  const season = page.getByLabel("賽季", { exact: true })
  for (const key of ["set17", "set14", "set13", "set19"]) {
    await season.selectOption(key)
    await expect(season).toHaveValue(key)
    if (key === "set17") await expect(page.getByText("過渡盤面", { exact: true })).toBeVisible()
    else await expect(page.getByText("過渡盤面", { exact: true })).toHaveCount(0)
  }
  await expect(page.getByLabel("S19 練習設定", { exact: true })).not.toBeVisible()
  await expect(page.getByRole("button", { name: "S19 設定", exact: true })).toBeVisible()
})

test("settings fit mobile viewport and typing does not trigger game hotkeys", async ({ page }) => {
  await openSettings(page)
  await page.getByText("解鎖與特殊規則設定", { exact: false }).click()
  await page.getByLabel("搜尋棋子", { exact: false }).pressSequentially("gwen")
  await expect(page.getByRole("checkbox", { name: /^關/ })).toBeVisible()
  await expect(page.getByLabel("目前金錢", { exact: true })).toHaveValue("80")
  await page.getByLabel("搜尋棋子", { exact: false }).fill("吉茵珂絲")
  await expect(page.getByRole("checkbox", { name: /^吉茵珂絲/ })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  expect(overflow).toBe(false)
  await page.screenshot({ path: `test-results/s19-${test.info().project.name}.png`, fullPage: true })
  await closeSettings(page)
  const controlsBox = await page.getByLabel("初始等級").boundingBox()
  expect(controlsBox!.x).toBeGreaterThanOrEqual(0)
  expect(controlsBox!.x + controlsBox!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
})

test("native dragging moves a seven-cost from bench to board", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "Native HTML drag uses mouse; mobile keyboard placement is covered above")
  await openSettings(page)
  await page.getByText("解鎖與特殊規則設定", { exact: false }).click()
  await page.getByRole("checkbox", { name: /^巴龍納什/ }).check()
  await page.getByText("7 費棋子購買區", { exact: true }).click()
  await page.getByRole("button", { name: "購買 巴龍納什（7 金）", exact: true }).click()
  await closeSettings(page)
  await expect(page.getByLabel("備戰席 巴龍納什", { exact: true })).toHaveCSS("border-top-color", "rgb(255, 83, 164)")
  await page.getByLabel("備戰席 巴龍納什", { exact: true }).dragTo(page.getByTestId("space-0"))
  await expect(page.getByTestId("space-0")).toContainText("巴龍納什")
  await expect(page.getByText("2/7", { exact: true })).toBeVisible()
})

test("top drawer starts collapsed, overlays without moving the board and closes with Escape or backdrop", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "S19 設定", exact: true })
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
  const boardBefore = await page.locator(".battle-layout").boundingBox()
  await openSettings(page)
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  // Wait for the slide animation to finish before checking viewport geometry.
  await expect(page.getByRole("dialog")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)")
  const boardAfter = await page.locator(".battle-layout").boundingBox()
  expect(boardAfter!.y).toBe(boardBefore!.y)
  const drawerBox = await page.getByRole("dialog").boundingBox()
  expect(drawerBox!.y).toBe(0)
  expect(drawerBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height * .85 + 1)
  await page.getByText("解鎖與特殊規則設定", { exact: false }).click()
  await page.getByRole("checkbox", { name: /^艾希/ }).check()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).not.toBeVisible()
  await expect(trigger).toBeFocused()
  await openSettings(page)
  await expect(page.getByRole("checkbox", { name: /^艾希/ })).toBeChecked()
  await page.mouse.click(2, page.viewportSize()!.height - 2)
  await expect(page.getByRole("dialog")).not.toBeVisible()
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
})
