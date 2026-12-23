# Packing WebGL — Phase 02 + Phase 03 整合版

本版本以 `packing-webgl-phase02-color-studio.zip` 為基礎，整合色彩工作室、顏色碰撞規則、密度分布、遮罩、構圖控制、SVG/PDF 輸出及參數預設。

## 1. Color Studio

### Color Quantity
- 色彩數量控制：1–256。
- Generated palette：以均勻色相建立色板。
- Random colors：依 Seed 產生可重現的隨機色板。
- Custom RGB palette：每行輸入一組 RGB，R/G/B 各為 0–255；最多 256 行。
- Color weights：按色板順序輸入相對權重，例如 `3, 2, 1`。
- Save / Load preset：將色彩與構圖參數存於目前瀏覽器的 localStorage。

RGB 輸入範例：

```text
230, 57, 70
244, 162, 97
38, 70, 83
```

Custom RGB 模式以有效 RGB 行數作為色板數量；Generated / Random 模式則使用 Color Quantity 滑桿。

## 2. Color Collision

每個新圖形在嘗試放置時先從色板抽取顏色，再檢查與現有圖形的 RGB 距離：

\[D=\sqrt{(R_1-R_2)^2+(G_1-G_2)^2+(B_1-B_2)^2}\]

- `D = 0`：相同顏色，不允許重疊。
- `0 < D ≤ T`：相近顏色，不允許重疊。
- `D > T`：若 Nesting 開啟，允許沿用原本的巢狀重疊邏輯。
- 預設閾值 `T = 42`，可在 Color Similarity Threshold 調整，範圍 0–180。

注意：這裡使用 RGB Euclidean distance，並非感知均勻的 CIE Lab 色差。閾值越大，越多顏色會被視為相近並禁止彼此重疊。若關閉原本的 Nesting，所有圖形仍按原演算法避免重疊。

## 3. Density Map

`Density map — center density` 控制生成位置偏向畫面中心的程度：
- 0%：均勻隨機分布。
- 100%：強烈偏向中心區域。
- 中間值：在均勻分布與中心偏置之間混合。

此設定影響新圖形的取樣位置，不會移動已生成的圖形；調整後會重置場景。

## 4. Custom Mask

可選擇：
- Full canvas
- Circle
- Diamond
- Horizontal band
- Vertical band
- Custom polygon

Custom polygon 使用正規化座標（-1 至 1），每個頂點寫成 `x,y`，頂點之間以分號分隔。例如：

```text
-0.7,-0.5;0.7,-0.5;0.7,0.5;-0.7,0.5
```

系統會要求圖形的近似包圍方框四個角都在遮罩內，因此對不規則形狀採取較保守的邊界判定。自訂多邊形至少需要三個有效頂點。

## 5. Composition Control

Composition focus 可選 Balanced、Center、Left、Right、Top、Bottom，控制新圖形的取樣重心。可與 Density Map 及 Custom Mask 組合使用。

## 6. Export

- SVG：使用原有 `Download as SVG`，保留向量格式。
- PDF：按 `Print / Save as PDF`，系統會將目前作品以 SVG 向量內容開啟列印視窗；在瀏覽器列印目的地選擇 `Save as PDF`。

PDF 輸出使用瀏覽器列印功能，不是伺服器端 PDF 轉檔。

## 7. Presets

`Save preset` 儲存色彩模式、RGB 色板、權重、Seed、相似度閾值、色彩數量、密度、遮罩、多邊形座標及構圖焦點。`Load preset` 可在同一瀏覽器還原。localStorage 不會自動跨瀏覽器或裝置同步。

## 8. Build

需要 Node.js 18.16.0 或以上。

```bash
npm ci
npm run build
```

Build 會先產生 `docs/` 網頁，再由 Webpack 編譯 TypeScript。部署 GitHub Pages 時，選擇 `main` 分支的 `/docs` 資料夾。

## 9. 驗收建議

1. Generated、Random、Custom RGB 三種模式都能正常建立色板。
2. 測試 1、12、256 色；Custom RGB 測試 1 行與多行輸入。
3. 設定相同 RGB，確認 Nesting 開啟時仍不會彼此重疊。
4. 設定兩個 RGB 距離小於閾值的顏色，確認彼此不重疊。
5. 提高閾值後，確認更多顏色組合被限制重疊。
6. 測試 Circle、Diamond、Horizontal、Vertical 及 Polygon 遮罩，確認圖形不越界。
7. 測試 Density 0%、50%、100% 及各 Composition focus。
8. 測試 SVG 下載、Print / Save as PDF，以及 Preset 儲存／載入。

## 實作狀態

已修改 TypeScript 原始碼並完成 TypeScript 靜態檢查（使用臨時補足原始 ZIP 缺失的頁面介面宣告）。完整 `npm ci` / Webpack build 仍需在可取得 npm registry 與 GitHub 依賴的環境執行；不可將本地靜態檢查視為完整正式建置成功。
