# Packing WebGL：自訂色彩數量改造

本版本將原本的 Palette 選單改為 **Color quantity** 滑桿，可設定 1–256 種可用色彩。

## 使用方式

開啟網站後，在 **Display → Color quantity** 調整滑桿：

- 最小值：1
- 最大值：256
- 預設值：12
- 步進：1

此數值代表本次生成可使用的色彩庫大小。程式先建立指定數量的色彩，再由每個新生成的形狀從色彩庫中隨機選取。因為分配方式是隨機抽選，畫面不一定會在每次生成時用盡色彩庫內的所有顏色；但不會使用色彩庫以外的顏色。

色彩庫使用均勻分布的 HSL 色相（飽和度 70%、明度 50%），轉換成 RGB 後交給原本的 WebGL / SVG 繪圖流程。調整色彩數量會重置目前圖案，避免舊色板與新色板混在同一張畫面。

> 注意：啟用 High contrast 時，顯示顏色仍會依原始功能覆寫成黑／白；此時色彩數量設定仍然存在，但畫面不會呈現完整色板。

## 修改內容

| 檔案 | 修改 |
|---|---|
| `src/generate-page.ts` | 將 Palette Picker 換成 1–256 的 Range 控制項 |
| `src/ts/parameters.ts` | 新增 `colorQuantity` 參數及變更時重置畫面的 observer |
| `src/ts/main.ts` | 每幀將色彩數量同步給 ColorPicker（色板只在數量改變時重建） |
| `src/ts/color/color-picker.ts` | 建立 1–256 色的 HSL 色彩庫，並從色彩庫選色 |
| `docs/index.html` | 更新已建置網站的控制介面 |
| `docs/script/main.min.js` | 更新已建置網站的執行程式 |

另外，色彩數量為 1 時，沒有「不同於父層」的替代顏色。原版程式的 `do...while` 會在這個情況無限循環；本版本會在無替代顏色時安全地返回唯一顏色。

## 本地開發

專案需要 Node.js 18.16 或更新版本。

```bash
npm ci
npm run dev
```

此專案原本使用 `npm run build` 產生頁面、TypeScript bundle 及相關靜態檔案。修改來源碼後可執行：

```bash
npm run build
```

`npm run build` 需要 `webpage-templates` 及 package.json 中的開發依賴。若網絡無法連接 npm registry / GitHub，需先解決依賴下載問題。

## 分享設定

控制項使用新的 URL 參數 ID：

```text
page:range:color-quantity-range-id=12
```

舊版 `page:picker:palette-picker-id` 參數已不再使用。
