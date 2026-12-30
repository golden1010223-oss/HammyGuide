# DEVELOPMENT — 開發流程與技術紀錄

> 狀態：2026-12-16 已可在本機跑起來。平板斷點改為 768。部署改成單一 Render Web Service，由 Express 同時提供 API 與建置後的 Vue。

## 1. 開發環境（規劃）

| 項目 | 版本／工具 |
|---|---|
| Node.js | 20 以上（本機以 `node -v` 為準） |
| 套件管理 | npm workspaces（client / server / shared） |
| 前端 | Vue 3、Vite、Vue Router、Pinia、GSAP（含 ScrollTrigger、Draggable、Flip）、Leaflet（lazy）、Three.js（lazy） |
| 後端 | Express、Mongoose、helmet、cors、express-rate-limit、zod／express-validator、dotenv |
| 測試 | Vitest（shared 純函式、前端元件）、Supertest（API） |
| 程式風格 | ESLint + Prettier、EditorConfig |
| 資料庫 | 本機未設定 MONGODB_URI 時用 mongodb-memory-server；上線用 MongoDB Atlas |
| 部署 | Render 單一 Web Service（見 render.yaml）；也可以用 Vercel（見 vercel.json） |

## 2. 本機啟動

```bash
npm install
npm test
npm run dev
```

`npm run dev` 會同時開 Vite（http://localhost:5173）與 Express（http://127.0.0.1:3000）。Vite 把 `/api` 轉到後端。沒有 `MONGODB_URI` 時，後端啟動記憶體資料庫；資料庫是空的就會自動寫入 seed。照片衍生物用 `npm run photos` 重產。

正式建置：

```bash
npm run build
NODE_ENV=production MONGODB_URI="mongodb+srv://…" npm start
```

沒有 Atlas 連線字串時，正式環境會拒絕啟動，避免把記憶體資料庫當成上線資料庫。

## 3. Git 分支與提交規範

- `main`：可部署版本（Render 自動部署）；`develop`：整合分支；`feature/<模組>-<簡述>`：功能分支（例 `feature/habitat-collision`）。
- 加分功能（3D、地圖、AI、帳號）一律在獨立分支，**未完成不合併**，README 狀態維持「規劃中」。
- Commit 採 Conventional Commits：`feat:` `fix:` `docs:` `style:` `refactor:` `test:` `chore:`，訊息可用中文。
- 每個 PR 附：截圖／錄影、測試結果、對應 PROPOSAL 章節、是否影響資料來源。

## 4. 程式慣例

- 元件 PascalCase、composable `useXxx`、檔名 kebab-case（非元件）。
- 顏色、間距、字級只能用 tokens（`client/src/styles/tokens.css`），不得寫死色碼。
- 動畫必須透過 `useMotionPreference` 判斷模式，並在元件卸載時 revert GSAP context。
- 任何照護內容（文字或數值）必須來自 seed 資料並附 sourceRefs；元件中不得寫死照護數值。
- 機密只放後端 `.env` 或 Render 環境變數；`VITE_` 變數視為公開。

## 5. 測試與檢查清單

- [ ] shared/habitat：出界、重疊（含旋轉）、剩餘面積、評估分級單元測試
- [ ] server/healthEngine：每條紅旗規則都會得到等級 3；「新環境／換飼料」不會降級
- [ ] API：所有 MVP endpoint 回應格式與錯誤處理
- [ ] RWD：360 / 768 / 1024 / 1440
- [ ] Lighthouse 行動：Performance ≥85、Accessibility ≥95
- [ ] prefers-reduced-motion、角色關閉、鍵盤操作
- [ ] iOS Safari、Android Chrome 實機

## 6. 部署

| 服務 | 設定 |
|---|---|
| Render Web Service | 用 repo 根目錄的 render.yaml。Build：`MONGOMS_DISABLE_POSTINSTALL=1 NPM_CONFIG_PRODUCTION=false npm install && npm run build`。Start：`npm start`。Health：`/api/v1/health` |
| 環境變數 | `MONGODB_URI` 必填。`CLIENT_ORIGIN` 填網站自己的網址。本機 AI 用 `AI_GATEWAY_API_KEY`，Vercel 用 OIDC。可選 `AI_GATEWAY_MODEL` |
| MongoDB Atlas | 建立叢集、資料庫使用者，Network Access 允許部署環境連線（Vercel 沒有固定出口，預覽可暫時用 `0.0.0.0/0`），把連線字串貼到 `MONGODB_URI` |
| Vercel | 專案根目錄，不是 `client/`。Framework preset：Vite。Install：`MONGOMS_DISABLE_POSTINSTALL=1 NPM_CONFIG_PRODUCTION=false npm install`。Build：`npm run build`。Output Directory：`client/dist`。`/api/*` 由 `api/index.js` 的 Express 處理，其他路徑回到 `index.html`。空的 Atlas 在第一次 API 請求時寫入 seed。必填環境變數只有 `MONGODB_URI` |

（實際設定以部署當時 Render、Vercel 與 Atlas 官方文件為準。）

## 7. 階段紀錄（Phase Log）

### Phase 1 — 企劃與規格（2026-12-16）✅ 待使用者確認

- 完成：PROPOSAL.md（企劃、架構圖、8 頁規格、設計規範、Figma 規劃、資料庫、API、資料夾、開發計畫、配置器邏輯、健康規則引擎、AI 設計、風險、無障礙）、docs/design-reference.md、docs/animation-interaction-spec.md、docs/wireframes.md、SOURCES.md（12 筆已查證來源＋2 筆書目確認）、README.md、AI_LOG.md、.env.example、.gitignore。
- 技術決策：
  - 採 npm workspaces 單一 repo（client / server / shared），shared 放前後端共用的配置器幾何與評估純函式。
  - 新增 `sources` 集合，所有內容以來源 id 引用。
  - 品牌色中焦糖棕與柔和橘、鼠尾草綠在米白底上的對比不足以作小字，新增 caramel-700 #8A5535、sage-700 #4F6E52 等衍生色。
  - 字體：Noto Sans TC＋Huninn＋Nunito（皆於 Google Fonts 確認可載入）。
  - 依使用者 2026-12-16 提供的手機首頁參考圖，確立「真實攝影＋插畫角色」方向，並擴充動畫與互動規格。
- 未完成／下一步：Figma 高保真仍是企劃文件，不是上線阻礙。程式已依這份規格做出可操作的版本。

### Phase 2–7 — 實作（2026-12-16）

- shared：配置器幾何、評估、健康規則，Vitest。
- server：Express、Mongoose、記憶體 Mongo、seed、API 測試。來源用代碼字串（`sourceCodes`），不是 ObjectId，避免巢狀 populate。
- client：八個主要流程、Hammy SVG、GSAP 首頁、照片 srcset。拖曳用 Pointer Events，沒有另外掛 GSAP Draggable。卡片翻面用 CSS，沒有掛 Flip plugin。
- 照片：作者拍攝的豆花與鼠餅。`scripts/process-photos.mjs` 產出 WebP／AVIF。模糊的 douhua-02 留在原始檔，不進頁面。
- 平板寬度用 768，不再用企劃初稿的 834。
- 尚未接 ESLint。Lighthouse 與實機瀏覽器還沒跑。

### 動態加強（2026-12-16）

- 換頁時一隻倉鼠跑過畫面，不擋新頁面載入。減少動態時直接換頁。
- 第一次進站有跑輪載入畫面，可跳過；減少動態不出現。
- 首頁：標題逐字彈出、照片遮罩、滾動視差、裝飾層、釘選的「從到家到每一天」、橫向章節、背景換色、頂端倉鼠進度。
- 按鈕按下去立刻回饋，不再用會拖住游標的磁吸。卡片有傾斜與高光；桌機完整動態有跟隨游標的圓點。飲食篩選用 GSAP Flip。配置器物件彈入、吸附、重疊搖晃、合格發光，存檔有彩紙。
- 動畫失敗時文字與按鈕維持可見，不先把透明度設成 0。

### 視覺、主題與問答（2026-12-16）

- 標題與按鈕用自架的 jf open 粉圓（Huninn），內文仍用 Noto Sans TC。卡片、輸入框、按鈕都是大圓角。
- 主題存在這台瀏覽器：奶油、聖誕、薄荷、夜晚。聖誕有下雪，頁首可以關掉。
- 桌機（精細指標且寬度至少 1024）的配置器是 Three.js，手機與平板維持平面檢查。
- `/api/v1/ai/chat` 在有 AI Gateway 時生成回答，失敗或沒有金鑰時用站內規則。50 克黃金鼠的食量只依台灣愛鼠協會「大約體重十分之一」換算，並註明不是各來源共識。

### 仍是規劃中

- 具名動物醫院、電話、地址
- 具體商品、品牌、價格
- 音效
- 帳號系統
