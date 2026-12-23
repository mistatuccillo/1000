# Packing WebGL — Phase 02 + Phase 03 整合版本

此版本在 Phase 02 Color Studio 基礎上加入 Phase 03 Composition / Mask / Export / Preset 工作流程。

## 主要功能

- 色彩數量 1–256。
- Generated palette、Seeded Random Colors、Custom RGB palette。
- 每色權重及色板預覽。
- RGB 色彩相似度閾值；相同或相近顏色禁止互相重疊。
- Density Map（中心密度取樣）。
- Custom Mask（圓形、菱形、橫向／直向帶狀、自訂多邊形）。
- Composition Focus（Balanced、Center、Left、Right、Top、Bottom）。
- SVG 匯出及瀏覽器列印 PDF。
- 色彩與構圖 Preset 儲存／載入。

## 開始使用

1. 解壓縮此專案。
2. 直接開啟 `docs/index.html` 可預覽已打包的版本（建議透過本機 HTTP server 開啟，避免瀏覽器對部分資源的限制）。
3. 修改 TypeScript 後，使用 Node.js 18.16+ 執行 `npm ci` 和 `npm run build`。
4. GitHub Pages 使用 `main` 分支的 `/docs` 資料夾。

完整操作及參數說明見 `PHASE_02_03_INTEGRATED_GUIDE_zh-TW.md`。

## 技術說明

顏色相似度採 RGB Euclidean distance，而非 CIE Lab。Density Map 以中心偏置機率影響新圖形的生成位置；Custom Mask 對新圖形的近似包圍方框進行保守邊界檢查。PDF 是透過瀏覽器列印目前 SVG 向量作品產生。

此 ZIP 已包含更新後的 `docs/script/main.min.js`。原始碼靜態 TypeScript 檢查通過；本次執行環境的 npm 安裝未能完成，因此仍建議在可正常連接 npm registry / GitHub 的環境重新執行正式 `npm ci && npm run build`。
