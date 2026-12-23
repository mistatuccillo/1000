# Packing WebGL — Phase 02 Color Studio

## 新增功能

- Color quantity：沿用原有 1–256 滑桿。
- Generated palette：均勻分布色相的基礎色板。
- Random colors：以 Seed 產生可重現的隨機色板；Generate random colors 會建立新 Seed。
- Custom HEX palette：輸入 1–256 個 HEX 色彩，支援逗號、空格或分號分隔。
- Color weights：依色板順序設定權重，例如 `3, 2, 1`。權重越高，被抽中的機率越高；未填權重預設為 1。
- Palette Seed：隨機色板及圖形顏色抽選使用可重現的偽隨機序列。
- Save / Load palette：使用瀏覽器 localStorage 儲存及讀取設定。
- Color preview：即時顯示目前色板。

## 使用方法

1. 開啟網站，在 Display 區域找到 Color quantity。
2. 選擇 Generated palette、Random colors 或 Custom HEX palette。
3. Random colors：按 Generate random colors 產生新的隨機色板；Seed 相同時可重現色板與顏色抽選序列。
4. Custom HEX palette：輸入例如 `#E63946, #F4A261, #264653`。
5. Color weights 可選填，例如 `3, 2, 1`。對應顏色的抽選權重分別為 3、2、1。
6. 按 Save palette 儲存到目前瀏覽器；按 Load palette 載入。
7. 改變色彩設定會重置 Packing 場景，避免同一畫面混合舊色板與新色板。

## 開發與重新建置

專案需要 Node.js 18.16.0 或以上版本。

```bash
npm ci
npm run build
```

`npm run build` 會先生成頁面，再使用 Webpack 編譯 TypeScript 至 `docs/script/main.min.js`。

## 部署

GitHub Pages 設定：`Deploy from a branch` → Branch `main` → Folder `/docs`。

## 注意

- Custom HEX palette 的實際色彩數量由輸入的有效 HEX 色彩數量決定；上限 256。
- Color quantity 滑桿控制 Generated / Random 模式的色彩數量。
- Color weights 是相對權重，不是百分比。系統會在排除父層顏色後，按權重抽選。
- Save palette 儲存在目前瀏覽器的 localStorage，不會自動同步至其他裝置或瀏覽器。
- Random colors 使用 Seeded PRNG；按 Generate random colors 會更新 Seed。相同 Seed 和相同設定可重現結果。
