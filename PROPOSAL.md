# HammyGuide｜新手倉鼠照護與空間規劃平台 — 正式網站企劃書

> 版本：v0.2｜日期：2026-12-16｜狀態：企劃已進入實作。平板斷點以 **768px** 為準（原 Figma 規劃寫 834，已更正）。部署改為單一 Render Web Service，由 Express 提供 Vue 靜態檔（見 `render.yaml`）。照護數據仍只引用 [SOURCES.md](./SOURCES.md)。
> 本企劃書中的照護數據皆引用 [SOURCES.md](./SOURCES.md) 已查證來源，以 [S01] 等編號標示；未查證的內容一律標為「待查證」。

## 目錄

1. 專案背景、目標與目標使用者
2. 網站架構圖（Sitemap、系統架構、部署）
3. 各分頁功能規格（8 頁）
4. 色彩、字體及版型規範
5. Figma 介面設計規劃
6. 資料庫架構與 REST API
7. 專案資料夾架構
8. 階段性開發計畫
9. 動畫與互動計畫（摘要）
10. 空間配置器邏輯設計
11. 健康評估規則引擎設計
12. Hammy AI 設計
13. 風險與對策
14. 無障礙設計
15. 需要確認的決策

---

## 1. 專案背景、目標與目標使用者

### 1.1 背景

- 新手飼主常在社群、購物網站、論壇之間搜尋資訊，資料品質參差，且常見「小籠＋小跑輪＋薄墊料」等過時建議。多個動物福利與獸醫組織目前建議的籠子底面積、墊料深度、跑輪直徑都明顯大於傳統寵物籠（見 SOURCES.md 關鍵數據表）。
- 不同品種（黃金鼠與侏儒倉鼠）需求不同，但多數資料未區分。
- 健康警訊（例如濕尾／腹瀉）延誤就醫可能致命 [S01][S07][S08]，新手需要清楚、保守的提醒。

### 1.2 專案目標

| 目標 | 可驗收指標 |
|---|---|
| 一站整合新手需要的資訊與工具 | 8 個分頁皆可由首頁 2 次點擊內到達 |
| 資訊可信 | 每篇照護文章、每筆食物、每條健康規則都有 ≥1 筆來源；無來源者顯示灰色「資料不足」 |
| 具實際功能 | 搜尋、篩選、清單進度、健康評估、配置器拖曳／旋轉／碰撞／儲存皆可操作並寫入資料庫或 localStorage |
| 視覺與互動吸引力 | 依 docs/animation-interaction-spec.md 完成優先項目；Lighthouse 行動版 Performance ≥ 85 |
| 響應式 | 360px、768px、1024px、1440px 四種寬度無破版 |

### 1.3 目標使用者（Persona）

| Persona | 描述 | 需求 | 對應功能 |
|---|---|---|---|
| 小安（19 歲，大學生，準備飼養） | 在寵物店看到黃金鼠很想養，預算有限，租屋 | 要買什麼、籠子多大、能不能養 | 新手指南、準備清單、用品、配置器 |
| 阿哲（24 歲，上班族，飼養 2 週） | 剛買一隻三線鼠，牠一直躲著不出來 | 正常嗎？要怎麼親近？可以吃什麼？ | 指南「適應與信任」、飲食百科、Hammy AI |
| 陳媽媽（42 歲，替孩子飼養） | 倉鼠尾巴濕濕的、精神差 | 要不要看醫生、哪裡能看倉鼠 | 健康評估（紅旗提醒）、動物醫院查詢 |

### 1.4 範圍分級

| 分級 | 項目 |
|---|---|
| **MVP（本次期末優先完成）** | 首頁與導覽、新手指南＋清單、飲食百科、健康評估表單、2D 配置器、用品頁、醫院資訊頁（列表）、前後端＋資料庫串接、RWD、GSAP／ScrollTrigger 動畫、GitHub＋Render 部署 |
| **時間允許** | Three.js 3D 預覽、Leaflet 地圖、Hammy AI 即時問答、使用者帳號與雲端配置儲存 |
| **未來延伸** | 3D 小倉鼠全站互動、養鼠日誌、體重與健康紀錄、AI 圖片辨識輔助、溫濕度感測器串接、寵物攝影機整合、個人化提醒、手機 App |

---

## 2. 網站架構圖

### 2.1 Sitemap

```mermaid
graph TD
  Home["首頁 Home /"] --> Care["新手飼養指南 /care"]
  Home --> Food["飲食百科 /foods"]
  Home --> Health["健康初步評估 /health-check"]
  Home --> Habitat["空間配置器 /habitat"]
  Home --> Supplies["用品推薦 /supplies"]
  Home --> Vet["動物醫院查詢 /vets"]
  Home --> AI["Hammy AI /hammy（時間允許）"]
  Care --> CareArticle["章節 /care/:slug"]
  Care --> Checklist["新手準備清單 /care/checklist"]
  Food --> FoodDetail["食物詳細 /foods/:slug"]
  Health --> HealthResult["評估結果 /health-check/result"]
  Habitat --> HabitatSaved["我的配置 /habitat/:layoutId"]
  Supplies --> SupplyDetail["用品詳細 /supplies/:slug"]
  Vet --> VetDetail["醫院詳細 /vets/:id"]
  Home --> About["關於與設計理念 /about"]
  Home --> Sources["資料來源 /sources"]
  Home --> Settings["設定（動態／角色／音效）全站面板"]
```

### 2.2 系統架構

```mermaid
flowchart LR
  subgraph Browser["使用者瀏覽器"]
    Vue["Vue 3 SPA<br/>Vue Router + Pinia<br/>GSAP / ScrollTrigger<br/>Three.js（lazy）/ Leaflet（lazy）"]
    LS[("localStorage<br/>清單進度・動態設定・未登入配置")]
  end
  subgraph Render["Render"]
    Static["Static Site<br/>client/dist"]
    API["Web Service<br/>Node.js + Express<br/>/api/v1"]
  end
  Atlas[("MongoDB Atlas<br/>hamsterSpecies・careArticles・foods<br/>products・clinics・healthRules<br/>layouts・users")]
  LLM["AI 供應商 API（時間允許）"]
  OSM["OpenStreetMap 圖磚"]
  Vue <--> LS
  Static -- "HTML/JS/CSS" --> Vue
  Vue -- "REST JSON (fetch)" --> API
  API -- "Mongoose" --> Atlas
  API -- "伺服器端呼叫，API Key 只在後端" --> LLM
  Vue -- "地圖圖磚" --> OSM
```

### 2.3 部署與流程

```mermaid
flowchart LR
  Dev["本機開發"] -- "git push" --> GH["GitHub repo<br/>main / develop / feature/*"]
  GH -- "Auto deploy (main)" --> RS["Render Static Site<br/>build: npm run build -w client"]
  GH -- "Auto deploy (main)" --> RW["Render Web Service<br/>start: npm start -w server"]
  RW -- "環境變數於 Render 後台設定" --> Atlas[("MongoDB Atlas")]
```

> Render 免費方案的 Web Service 閒置後會休眠，首次請求需要等待喚醒；前端需顯示載入動畫（G1）並以重試處理。正式規格以 Render 官方文件為準，部署時再確認。

---

## 3. 各分頁功能規格

共通規格：每頁皆有 Header（Logo、導覽、設定）、Footer（來源、免責、素材授權）、Hammy 浮動角色（可關閉）。所有 API 載入有 **loading / empty / error** 三種狀態。

### 3.1 首頁 Home（/）

- **目的**：第一眼吸引、導流至各功能。視覺參考見 [docs/design-reference.md](./docs/design-reference.md)。
- **區塊**（由上而下）：
  1. Hero：真實倉鼠照片（攝影者 credit chip）、kicker「YOUR LITTLE FRIEND DESERVES THE BEST」、主標「小小的生命，值得大大的用心。」、副標、CTA「開始飼養指南」「打造我的鼠窩」。
  2. 「今天想了解什麼？」快速入口：新手指南／飲食百科／健康評估／空間配置器（色塊卡＋照片）。
  3. AI 小倉鼠 Hammy 介紹（角色、個性、對話泡泡、「再說一句」小知識）。
  4. 常見飲食問題：可翻面的「可以吃嗎？」卡片（資料來自 foods API）。
  5. 健康評估快速入口：三步驟說明＋警語。
  6. 空間配置器展示：迷你可拖曳 demo。
  7. 熱門飼養知識：橫向卡片列（careArticles 依 views 排序）。
  8. 網站特色與設計理念：計數器（真實資料數量）、互動色票、設計理念文字。
- **元件**：`HeroSection`、`QuickEntryGrid`、`HammyIntro`、`FoodFlipCard`、`HealthTeaser`、`MiniHabitatDemo`、`ArticleCarousel`、`FeatureStats`、`PaletteSwatches`。
- **使用者流程**：進入 → 看 Hero → 點 CTA 或入口卡 → 對應頁面；或捲動瀏覽 → 迷你配置器拖曳 → 「打開完整配置器」。
- **狀態**：API 失敗時，熱門知識與飲食卡顯示「暫時無法載入」＋重試按鈕；其餘靜態內容不受影響。
- **驗收**：Hero 文字與兩顆 CTA 在 360px 寬度第一屏可見；4 張入口卡皆可點；計數器數字等於 API 回傳數量；減少動態模式下無位移動畫。

### 3.2 新手飼養指南 Care Guide（/care）

- **章節**（每章為一篇 careArticle，含品種差異標籤）：
  1. 養倉鼠前的準備事項（壽命、夜行性、花費與時間）
  2. 黃金鼠與其他常見倉鼠種類的差異
  3. 不同種類適合的生活環境
  4. 溫度與濕度管理
  5. 籠子、跑輪、墊料及躲避屋選擇
  6. 飲水與日常餵食
  7. 剛到新環境的適應方式
  8. 如何建立信任及親近倉鼠
  9. 清潔與日常照護
  10. 常見錯誤飼養觀念（迷思 vs 事實翻牌）
- **品種切換**：黃金鼠（敘利亞倉鼠 *Mesocricetus auratus*）、一線鼠（坎貝爾侏儒倉鼠 *Phodopus campbelli*）、三線鼠（冬白／加卡利亞侏儒倉鼠 *P. sungorus*）、老公公鼠（羅伯羅夫斯基倉鼠 *P. roborovskii*）、中國倉鼠（*Cricetulus griseus*）。俗名在不同地區用法不一，**資料庫以學名為主鍵**；中文俗名對應請於內容建置時再次查證。
- **來源呈現**：每段落末端以上標 [1][2] 連到 SOURCES；若各來源數據不同，顯示「來源分歧」提示框並列出各來源數值（例如墊料深度 20cm [S05][S08] vs 25cm [S01]）。
- **新手準備清單**（/care/checklist）：分「到家前」「到家第一週」「每日／每週」三組；勾選即存 localStorage（登入後同步 users，時間允許）；進度環顯示百分比；完成 100% 觸發慶祝（C4）。
- **驗收**：重新整理頁面後清單進度保留；品種切換後品種專屬內容改變、共通內容不變；每章至少一筆來源。

### 3.3 飲食百科 Food Library（/foods）

- **分類**：主食飼料、穀物與種子、蔬菜、水果、蛋白質來源、零食與點心、不適合及危險食物。
- **安全等級**：🟢 適當餵食 `safe`／🟠 需限制或注意 `caution`／🔴 不適合或危險 `avoid`／⚪ 資料不足 `unknown`。
- **分級規則**（避免捏造）：
  - 等級必須由 ≥1 筆已查證來源支持，否則一律 `unknown`（灰）。
  - **來源互相矛盾時採保守等級**並顯示「來源分歧」。例：葡萄——RSPCA 指出可能對囓齒類有毒 [S04]，香港漁護署卻列為可餵食 [S09] → 標紅並說明分歧；洋蔥——PDSA 列在可食蔬菜清單 [S01]，台灣愛鼠協會列為不可餵食 [S11] → 標紅並說明分歧；柑橘——PDSA 表示目前證據未定、建議先避免 [S01] → 標橘或灰（待內容審查決定）。
  - 份量與頻率只有在來源明確寫出時才顯示（例如 PDSA：蔬果香草每天約一至兩茶匙 [S01]）；否則顯示「目前未找到可靠份量資料」。
- **功能**：關鍵字搜尋（中文名、英文名、別名）、分類多選、安全等級篩選、品種篩選、排序（名稱／安全等級）、詳細抽屜（照片、適合品種、安全等級、餵食方式、份量頻率、注意事項、來源、相關產品連結）。
- **相關產品**：只連到 products 集合中已查證的項目或通路首頁，不顯示未經查證的價格。
- **驗收**：輸入「蘋果」可在 300ms 內篩出；組合篩選（水果＋紅色）正確；URL query 同步（可分享篩選結果）；無資料時顯示空狀態。

### 3.4 健康狀況初步評估 Health Check（/health-check）

- **表單步驟**：① 基本資料（品種、年齡、最近是否到新環境、是否換飼料）→ ② 精神活動力、食慾、飲水 → ③ 糞便、體重變化、呼吸 → ④ 外觀異常、受傷出血、其他症狀（多選＋自由文字）→ 結果。
- **輸出**：可能相關因素、建議觀察項目、基本照護注意事項、就醫急迫程度（4 級）、建議醫療資源（連到 /vets 並帶入「可診治倉鼠」篩選）。
- **強制規則**：任何紅旗症狀 → 最高急迫級，**不因「剛到新環境」或「換飼料」而降級**；不顯示疾病名稱作為診斷、不提供藥物或劑量；每頁顯示免責聲明。詳見第 11 章。
- **資料保存**：預設不上傳到伺服器（隱私）；僅在使用者按「儲存紀錄」且登入時保存（未來延伸）。規則評估於後端 `/api/v1/health-check/evaluate` 執行（規則可更新），前端保留離線備援規則副本（時間允許）。
- **驗收**：勾選「水樣腹瀉／尾部濕黏」無論其他選項為何，結果皆為「緊急」；結果頁不包含任何藥名；可列印。

### 3.5 倉鼠空間配置器 Habitat Builder（/habitat）

- **輸入**：籠子長、寬、高（cm）、品種、預計墊料深度（cm）。
- **物件**：跑輪、躲避屋、多室屋、沙盆、水壺、飼料盆、木橋、隧道、磨牙用品、墊料區域（深挖區）、探索與覓食區域。每種物件有預設尺寸，可自行修改（例如跑輪直徑）。
- **操作**：拖曳、調整位置（拖曳或方向鍵 1cm／Shift+方向鍵 5cm）、旋轉（90°／15°）、新增、刪除、複製、復原／重做、格線吸附、顯示實際尺寸與比例尺。
- **檢查**：重疊、超出籠子、剩餘平面空間、空間評估（底面積、墊料深度、跑輪直徑、躲避數量、自然行為區），詳見第 10 章。
- **儲存**：未登入 → localStorage＋「產生分享代碼」（POST /layouts 回傳 id，任何人可用連結讀取）；登入 → 存在使用者名下（時間允許）。可重新載入、另存、匯出 PNG。
- **驗收**：物件拖出籠外即顯示紅框與文字；兩物件重疊即提示；修改籠子尺寸後剩餘面積正確更新（以單元測試驗證）；儲存後以連結重新開啟配置完全一致。

### 3.6 倉鼠用品推薦 Supplies（/supplies）

- **分類**：籠子、跑輪、飼料、墊料、沐浴沙、躲避屋、水壺、磨牙用品、溫濕度感測器。
- **每項**：產品圖片（需授權）、用途、適用條件（品種、尺寸）、選購注意事項（引用來源，例如跑輪需實心跑面、足夠大使背部不彎曲 [S01][S05][S08]）、購買通路連結、價格參考（**僅在有查證日期與連結時顯示，並標示「查證日期」**）。
- **以「選購規格」優先於「品牌」**：MVP 先做「用品類型卡＋選購檢查表」，具體商品只在完成查證後加入，不足時顯示「規劃中」。
- **驗收**：不存在任何未附來源連結的價格；選擇品種後卡片上的「是否符合建議」標記正確。

### 3.7 動物醫院查詢 Vet Finder（/vets）

- **欄位**：醫院名稱、縣市、行政區、地址、電話、營業時間、是否有倉鼠診療（`yes / no / unknown`）、是否有特殊寵物（exotic）醫療、座標、Google Maps 導航連結、資料查證日期與方式（官網／電話）。
- **收錄原則**：只收錄經查證的真實醫院；「可診治倉鼠」必須有依據（醫院官網、公開服務項目或電話確認紀錄），否則標記 `unknown`；頁面常駐提醒「就醫前請先電話確認」。
- **MVP**：列表＋縣市／行政區篩選＋「可診治倉鼠」篩選＋導航連結；**時間允許**：Leaflet 地圖。
- **資料建置**：目前**尚未收錄任何醫院**（Phase 1 不捏造），將於 Phase 3 依第 15 章決定的範圍（例如先做雙北）逐筆查證。可評估使用政府開放資料（例如動物醫院名冊）作為基礎名單，再人工確認倉鼠診療能力——此資料集是否存在與欄位格式為**待查證**。
- **驗收**：篩選正確；每筆資料有查證日期；無資料縣市顯示「尚未收錄，歡迎提供」。

### 3.8 AI 小倉鼠助手 Hammy AI（/hammy 與全站浮動入口）

- **MVP（不需 AI）**：Hammy 角色作為品牌與導覽角色：2D SVG 插畫、眨眼／呼吸／反應動畫、預先寫好並附來源的小知識泡泡、FAQ 快速提問（答案取自資料庫的已查證內容，非生成）。
- **時間允許**：即時問答（RAG），詳見第 12 章。未啟用時入口顯示「Hammy 正在學習中（規劃中）」，不得假裝可回答。
- **驗收**：角色可關閉；角色不覆蓋 CTA 與表單；健康類問題一律附就醫提醒。

---

## 4. 色彩、字體及版型規範

### 4.1 品牌色（使用者指定）

| Token | 名稱 | HEX | 主要用途 |
|---|---|---|---|
| `--c-cream` | 米白色 | #FFF8ED | 全站背景 |
| `--c-milk` | 奶茶色 | #E8CDAF | 次要底色、卡片、分隔、指南主題 |
| `--c-caramel` | 焦糖棕 | #A66B45 | 品牌主色、大型按鈕底、插畫、配置器主題 |
| `--c-orange` | 柔和橘色 | #F2A65A | 強調、裝飾、Logo 句點、健康主題底色（淺化） |
| `--c-sage` | 鼠尾草綠 | #8FAF91 | 輔色、飲食主題、成功狀態底色 |
| `--c-brown` | 深棕文字 | #49372C | 主要文字 |

**衍生色（為了無障礙對比新增，色相取自品牌色）**

| Token | HEX | 用途 |
|---|---|---|
| `--c-caramel-700` | #8A5535 | 小字連結、kicker、焦點外框、實心按鈕（小字時） |
| `--c-sage-700` | #4F6E52 | 鼠尾草綠上的文字／綠色狀態文字 |
| `--c-milk-100` | #F6E9D9（建議，實作時再調）| 卡片淺底 |
| `--c-orange-100` | #FCE3C6（建議）| 健康主題淺底 |
| `--c-sage-100` | #DDE8DC（建議）| 飲食主題淺底 |

### 4.2 實際計算的 WCAG 對比（依 WCAG 2.x 相對亮度公式計算）

| 前景 | 背景 | 對比 | AA 一般文字（4.5） | AA 大字（3.0） | 結論 |
|---|---|---|---|---|---|
| 深棕 #49372C | 米白 #FFF8ED | **10.66:1** | ✅ | ✅ | 內文首選 |
| 深棕 #49372C | 白 #FFFFFF | 11.25:1 | ✅ | ✅ | |
| 深棕 #49372C | 奶茶 #E8CDAF | 7.39:1 | ✅ | ✅ | |
| 深棕 #49372C | 柔和橘 #F2A65A | 5.56:1 | ✅ | ✅ | 橘底按鈕用深棕字 |
| 深棕 #49372C | 鼠尾草綠 #8FAF91 | 4.67:1 | ✅（勉強） | ✅ | 可用，建議字重 ≥500 |
| 焦糖 #A66B45 | 米白 #FFF8ED | 4.14:1 | ❌ | ✅ | 只用於 ≥24px 標題或 ≥18.66px 粗體 |
| 焦糖 #A66B45 | 奶茶 #E8CDAF | 2.87:1 | ❌ | ❌ | 禁止作為文字配色 |
| 白 #FFFFFF | 焦糖 #A66B45 | 4.37:1 | ❌ | ✅ | 實心按鈕需 ≥18.66px 粗體，否則改 caramel-700 |
| 米白 #FFF8ED | 深棕 #49372C | 10.66:1 | ✅ | ✅ | 深色區塊／Footer |
| 柔和橘 #F2A65A | 米白 | 1.92:1 | ❌ | ❌ | 僅裝飾，不可作文字 |
| 鼠尾草綠 #8FAF91 | 米白 | 2.29:1 | ❌ | ❌ | 僅裝飾 |
| 白 | 柔和橘 | 2.02:1 | ❌ | ❌ | 禁止 |
| 白 | 鼠尾草綠 | 2.41:1 | ❌ | ❌ | 禁止 |
| caramel-700 #8A5535 | 米白 | 5.80:1 | ✅ | ✅ | |
| 白 | caramel-700 #8A5535 | 6.12:1 | ✅ | ✅ | |
| sage-700 #4F6E52 | 米白 | 5.40:1 | ✅ | ✅ | |

非文字元件（按鈕外框、輸入框邊、圖示）需 ≥3:1（WCAG 1.4.11）：輸入框邊框使用 caramel #A66B45（4.14:1 ✅）。

### 4.3 食物安全狀態色（文字＋圖示＋顏色三重編碼，不只靠顏色）

| 狀態 | 色票（徽章底） | 徽章文字色 | 對比（文字 vs 米白） | 圖示 | 標籤 |
|---|---|---|---|---|---|
| safe | #2F6B3A | 白 6.39:1 | 6.06:1 | ✓ 圓形 | 適當餵食 |
| caution | #A35A00 | 白 5.22:1 | 4.95:1 | ! 三角形 | 需限制或注意 |
| avoid | #B23A2E | 白 5.94:1 | 5.63:1 | ✕ 八角形 | 不適合／危險 |
| unknown | #5F5F5F | 白 6.39:1 | 6.05:1 | ? 菱形 | 資料不足 |

（淺色卡片底可使用 sage-100／orange-100 等，但狀態文字永遠用上表深色。）

### 4.4 字體

| 角色 | 字體 | 來源／授權 | 使用字重 | 備註 |
|---|---|---|---|---|
| 中文主字（內文、標題） | **Noto Sans TC** | Google Fonts，開源（SIL OFL） | 400 / 500 / 700 / 900 | 2026-12-16 已以 Google Fonts CSS2 API 確認可載入（HTTP 200）。主標用 900 |
| 中文圓體（角色對話、卡片小標、按鈕） | **Huninn 粉圓體**（justfont） | Google Fonts，開源 | 400（僅單一字重） | 同日確認 API 可載入。圓潤療癒、符合「可愛不幼稚」；勿用於長段內文 |
| 英文／數字（Logo、kicker、數字、尺寸標示） | **Nunito** | Google Fonts，SIL OFL | 400 / 600 / 700 / 800 | 同日確認可載入。圓潤無襯線，與粉圓體氣質一致 |
| 等寬（配置器座標、尺寸） | 系統 `ui-monospace` | — | — | 不額外下載 |

字型堆疊：
```css
--font-sans: "Nunito", "Noto Sans TC", system-ui, -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif;
--font-round: "Huninn", "Nunito", "Noto Sans TC", sans-serif;
```
（Nunito 放前面讓英數使用 Nunito、中文自動 fallback 到 Noto Sans TC。）

備選：LXGW WenKai TC（霞鶩文楷，手寫感，同日確認 Google Fonts 可載入）可用於「設計理念」引言；Fredoka 可用於 Logo 實驗。最終決定待 Figma 測試。

### 4.5 字級系統（流體字級，`clamp()`）

| Token | 手機 360px | 桌機 1440px | 行高 | 用途 |
|---|---|---|---|---|
| `--fs-display` | 34px | 64px | 1.2 | 首頁主標 |
| `--fs-h1` | 28px | 48px | 1.25 | 頁面標題 |
| `--fs-h2` | 22px | 34px | 1.3 | 區塊標題 |
| `--fs-h3` | 18px | 24px | 1.4 | 卡片標題 |
| `--fs-body` | 16px | 17px | 1.75 | 內文（中文行高較寬） |
| `--fs-small` | 14px | 14px | 1.6 | 說明、來源 |
| `--fs-kicker` | 12px | 14px | 1.4 | 英文大寫 kicker，letter-spacing 0.12em |

中文段落行長：手機全寬、桌機最大 36em。

### 4.6 間距、圓角、陰影

- **間距**（4px 基準）：`--sp-1` 4、`--sp-2` 8、`--sp-3` 12、`--sp-4` 16、`--sp-6` 24、`--sp-8` 32、`--sp-12` 48、`--sp-16` 64、`--sp-24` 96、`--sp-32` 128。區塊垂直間距：手機 48–64、桌機 96–128。
- **圓角**：`--r-sm` 8（輸入框）、`--r-md` 16（小卡）、`--r-lg` 24（卡片）、`--r-xl` 32（Hero 照片）、`--r-pill` 999（按鈕、chip）、不規則 blob（裝飾形狀以 SVG path）。
- **陰影**（暖色陰影，以深棕為基色）：
  - `--sh-1`：`0 1px 2px rgba(73,55,44,.06), 0 2px 6px rgba(73,55,44,.06)`
  - `--sh-2`：`0 4px 12px rgba(73,55,44,.08), 0 12px 24px rgba(73,55,44,.06)`（卡片）
  - `--sh-3`：`0 12px 32px rgba(73,55,44,.12), 0 24px 48px rgba(73,55,44,.08)`（hover、浮層）
  - `--sh-inset`：`inset 0 2px 4px rgba(73,55,44,.08)`（輸入框、凹槽）

### 4.7 斷點與版型網格

| 斷點 | 寬度 | 欄數 | 邊距 | 欄距 |
|---|---|---|---|---|
| mobile | < 640px | 4 | 20px | 16px |
| tablet | 640–1023px | 8 | 32px | 20px |
| desktop | 1024–1439px | 12 | 48px | 24px |
| wide | ≥ 1440px | 12（內容最大 1200px 置中） | auto | 32px |

**「不規則但有秩序」的作法**：以 12 欄網格為骨架，讓區塊刻意跨不同欄數與錯位（例如 7+5、5+7 交錯、卡片上下錯開 48px、照片溢出網格邊緣、blob 形狀底圖），但對齊點維持在網格線上。各區塊版型刻意不同：Hero（全寬照片＋文字疊層）、入口（2×2／錯位四宮格）、Hammy 介紹（左右分欄＋對話泡泡）、飲食（翻面卡 3 欄）、知識（橫向卡片列）、特色（數字＋色票帶）。

---

## 5. Figma 介面設計規劃

> 是否實際製作 Figma 檔需使用者決定（見第 15 章）。以下為建議的檔案結構與工作清單。

### 5.1 Figma 檔案頁面結構

| Figma Page | 內容 |
|---|---|
| 📌 Cover | 專案名、版本、日期、狀態 |
| 0 Moodboard | 參考圖（docs/assets/reference-home-mobile.jpg）、照片風格、插畫風格、競品截圖 |
| 1 Foundations | 色彩（含衍生色與對比標示）、字體、字級、間距、圓角、陰影、格線、圖示 |
| 2 Components | 元件庫（見 5.3） |
| 3 Hammy Character | 角色設計稿、表情表（開心、害羞、疑惑、搖頭、認真、睡覺）、動作分解（眨眼、跳、跑輪）、SVG 匯出規範 |
| 4 Wireframes | 低保真線框（對應 docs/wireframes.md） |
| 5 UI — Mobile 390 | 高保真手機版 |
| 6 UI — Tablet 768 | 高保真平板版（實作與驗收寬度為 768，不是 834） |
| 7 UI — Desktop 1440 | 高保真桌機版 |
| 8 Prototype | 互動原型流程 |
| 9 Handoff | 標註、動畫規格連結、切圖 |

### 5.2 Frame 清單（每頁 × 3 尺寸）

| 頁面 | Frames（每個皆有 Mobile 390 / Tablet 768 / Desktop 1440） |
|---|---|
| Home | Home-Default、Home-Menu-Open、Home-Settings-Panel |
| Care Guide | Care-Index、Care-Chapter（黃金鼠）、Care-Chapter（侏儒倉鼠）、Care-Checklist-0%、Care-Checklist-100%-Celebrate |
| Food Library | Food-List、Food-Filtered、Food-Card-Flipped、Food-Detail-Drawer、Food-Empty |
| Health Check | HC-Step1~4、HC-RedFlag-Banner、HC-Result-Urgent、HC-Result-Observe |
| Habitat Builder | HB-Setup（輸入尺寸）、HB-Editor、HB-Editor-Collision、HB-Evaluation-Panel、HB-Saved-Share、HB-3D（時間允許） |
| Supplies | Sup-List、Sup-Category、Sup-Detail |
| Vet Finder | Vet-List、Vet-Filtered、Vet-Empty-County、Vet-Map（時間允許） |
| Hammy AI | AI-Panel-Closed、AI-Panel-Open、AI-Typing、AI-Health-Answer、AI-Disabled（規劃中） |
| 共通 | Loading、404、API-Error、Toast |

### 5.3 元件庫（Components + Variants）

| 元件 | Variants / Properties |
|---|---|
| Button | variant: primary / soft / ghost / danger；size: sm / md / lg；state: default / hover / pressed / focus / disabled / loading；icon: none / left / right |
| Chip | type: filter / category / suggestion；selected: true/false |
| SafetyBadge | status: safe / caution / avoid / unknown；size: sm / md |
| Card | type: entry / article / food / product / clinic；theme: milk / sage / orange / caramel；state: default / hover / flipped |
| Input / Select / NumberStepper / Slider | state: default / focus / error / disabled |
| Checkbox（清單） | checked / unchecked / animating |
| Stepper | steps: 4；current: 1–4 |
| Accordion | open / closed |
| UrgencyMeter | level: 0–3 |
| HabitatItem | type: 11 種物件；state: default / selected / colliding / out-of-bounds |
| Drawer / Modal / Toast | position、state |
| Hammy | expression: happy / shy / curious / no / serious / sleep；size: sm / md / lg |
| PhotoCredit | — |
| Header / Footer / NavMenu | breakpoint: mobile / tablet / desktop |

### 5.4 Auto Layout 與命名規範

- 所有元件使用 Auto Layout，間距綁定 Variables（spacing tokens），顏色綁定 Variables（color tokens，含 Light 模式；深色模式列為未來延伸）。
- 命名：`Component/Variant=Value, State=Value`；Frame：`Page-State / Breakpoint`（例：`Food-List / 390`）。
- 文字樣式：`Display / H1 / H2 / H3 / Body / Small / Kicker`，各有 Mobile／Desktop 兩組。

### 5.5 Prototype 互動

| 互動 | Figma 設定 |
|---|---|
| CTA → 指南 | On click → Navigate，Smart animate 400ms ease-out |
| 食物卡翻面 | Variant 切換 flipped，Smart animate 500ms |
| 清單勾選 | Checkbox variant 切換 + 進度環 variant |
| 健康表單下一步 | Navigate，Slide in 300ms |
| 紅旗警示 | On click（勾選紅旗）→ Open overlay（頂部） |
| 配置器 | 以 2–3 個 Frame 示意拖曳前後與碰撞狀態（Figma 無法實作真實拖曳） |
| 漢堡選單 | Open overlay，Move in from right |

---

## 6. 資料庫架構與 REST API

> 下列 Schema 為 Mongoose 規劃稿；範例文件均標示「範例」，其中的照護內容只引用 SOURCES 已查證資料，id 與照片網址為示意。

### 6.1 集合關係

```mermaid
erDiagram
  hamsterSpecies ||--o{ careArticles : "speciesTags"
  hamsterSpecies ||--o{ foods : "suitableSpecies"
  hamsterSpecies ||--o{ layouts : "species"
  hamsterSpecies ||--o{ products : "suitableSpecies"
  foods }o--o{ products : "relatedProducts"
  users ||--o{ layouts : "owner (未來)"
  healthRules }o--o{ careArticles : "relatedArticles"
  sources ||--o{ careArticles : "sourceRefs"
  sources ||--o{ foods : "sourceRefs"
  sources ||--o{ healthRules : "sourceRefs"
  sources ||--o{ hamsterSpecies : "sourceRefs"
```

> 新增一個輔助集合 **sources**（來源書目），讓所有內容以 id 引用同一筆來源，避免重複與錯字；SOURCES.md 為其人類可讀版本。

### 6.2 共用子結構

```js
// 來源引用：每一筆「事實」都要能追溯
const SourceRef = new Schema({
  source: { type: ObjectId, ref: 'Source', required: true },
  note:   String,      // 例：「PDSA 建議 ≥25cm」
  quote:  String       // 原文短摘（選填，<= 300 字元）
}, { _id: false });

const ImageAsset = new Schema({
  url: String, alt: { type: String, required: true },
  credit: String, license: String, sourceUrl: String, retrievedAt: Date
}, { _id: false });
```

### 6.3 Schemas

**sources**
```js
{ code: { type: String, unique: true },      // 'S01'
  title: String, organization: String, url: String,
  type: { enum: ['welfare','veterinary','government','paper','ngo','other'] },
  language: String, accessedAt: Date, verified: Boolean, notes: String }
```

**hamsterSpecies**
```js
{ slug: { type: String, unique: true },       // 'syrian'
  scientificName: { type: String, required: true },
  names: { zhTW: [String], en: [String] },     // 俗名可多個
  group: { enum: ['syrian','dwarf'] },
  lifespanText: String,                         // 只存來源原文換算的文字
  social: { text: String, sourceRefs: [SourceRef] },
  husbandry: {                                  // 空間配置器使用的門檻（皆需來源）
    floorAreaCm2: { minimum: Number, recommended: Number, sourceRefs: [SourceRef] },
    beddingDepthCm: { minimum: Number, recommended: Number, sourceRefs: [SourceRef] },
    wheelDiameterCm: { minimum: Number, sourceRefs: [SourceRef] },
    cageHeightCm: { minimum: Number, sourceRefs: [SourceRef] },
    temperatureC: { min: Number, max: Number, sourceRefs: [SourceRef] }
  },
  images: [ImageAsset], status: { enum: ['draft','reviewed','published'] } }
// index: slug unique, scientificName
```

**careArticles**
```js
{ slug: { type: String, unique: true }, title: String, chapter: Number,
  category: { enum: ['prepare','species','environment','temperature','equipment',
                     'feeding','settling','trust','cleaning','myths'] },
  speciesTags: [{ type: ObjectId, ref: 'HamsterSpecies' }],   // 空陣列 = 全品種通用
  summary: String,
  blocks: [{ type: { enum: ['paragraph','tip','warning','sourceConflict','image','checklist'] },
             content: Schema.Types.Mixed, speciesOnly: [String], sourceRefs: [SourceRef] }],
  checklistItems: [{ key: String, label: String, group: { enum: ['beforeArrival','firstWeek','routine'] } }],
  views: { type: Number, default: 0 }, status: String, reviewedAt: Date }
// index: slug unique; text index (title, summary); { category: 1, chapter: 1 }; { views: -1 }
```

**foods**
```js
{ slug: { type: String, unique: true },
  name: { zhTW: String, en: String, aliases: [String] },
  category: { enum: ['staple','grainSeed','vegetable','fruit','protein','treat','unsafe'] },
  safety: { enum: ['safe','caution','avoid','unknown'], default: 'unknown' },
  safetyBySpecies: [{ species: { type: ObjectId, ref: 'HamsterSpecies' },
                      safety: String, note: String }],   // 例：侏儒倉鼠的含糖水果
  feedingMethod: String,
  portion: { text: String, sourceRefs: [SourceRef] },     // 無可靠依據時整個欄位留空
  cautions: [String],
  sourceConflict: { hasConflict: Boolean, summary: String },
  sourceRefs: { type: [SourceRef], validate: v => v.length > 0 || 'safety≠unknown 時必填' },
  relatedProducts: [{ type: ObjectId, ref: 'Product' }],
  image: ImageAsset, status: String, reviewedAt: Date }
// index: slug unique; text index (name.zhTW, name.en, name.aliases); { category: 1, safety: 1 }
```

**products**
```js
{ slug: String, name: String,
  category: { enum: ['cage','wheel','food','bedding','sand','hide','waterBottle','chew','thermoHygrometer'] },
  purpose: String, suitableSpecies: [{ type: ObjectId, ref: 'HamsterSpecies' }],
  specs: { lengthCm: Number, widthCm: Number, heightCm: Number, diameterCm: Number },
  buyingTips: [{ text: String, sourceRefs: [SourceRef] }],
  links: [{ label: String, url: String, checkedAt: Date }],
  priceRef: { amount: Number, currency: { type: String, default: 'TWD' },
              url: String, checkedAt: Date },            // 三者缺一則前端不顯示價格
  image: ImageAsset, isGenericType: Boolean,            // true = 用品類型卡（非特定品牌）
  status: String }
// index: { category: 1 }, slug unique
```

**clinics**
```js
{ name: String, county: String, district: String, address: String, phone: String,
  openingHours: [{ day: Number, open: String, close: String, note: String }],
  treatsHamsters: { enum: ['yes','no','unknown'], default: 'unknown' },
  exoticService: { enum: ['yes','no','unknown'], default: 'unknown' },
  verification: { method: { enum: ['website','phone','publicData'] },
                  evidenceUrl: String, verifiedAt: Date, verifiedBy: String },
  location: { type: { type: String, enum: ['Point'] }, coordinates: [Number] }, // [lng, lat]
  website: String, status: String }
// index: { county: 1, district: 1 }, { treatsHamsters: 1 }, location: '2dsphere'
```

**healthRules**
```js
{ code: { type: String, unique: true },            // 'RF-DIARRHOEA-WATERY'
  title: String, isRedFlag: Boolean,
  conditions: { all: [Condition], any: [Condition] },  // Condition = { field, op, value }
  urgency: { type: Number, min: 0, max: 3 },          // 3=緊急 2=盡快 1=觀察 0=無明顯警訊
  overridesContext: Boolean,   // true：不因「新環境／換飼料」降級
  factors: [String],           // 可能相關因素（非診斷）
  observe: [String], careTips: [String],
  resources: [{ type: { enum: ['vetFinder','article'] }, ref: String }],
  sourceRefs: [SourceRef], version: Number, active: Boolean }
// index: code unique, { active: 1, urgency: -1 }
```

**layouts**
```js
{ shareId: { type: String, unique: true },        // nanoid，分享連結用
  owner: { type: ObjectId, ref: 'User', default: null },
  name: String, species: { type: ObjectId, ref: 'HamsterSpecies' },
  cage: { lengthCm: Number, widthCm: Number, heightCm: Number, beddingDepthCm: Number },
  items: [{ uid: String, type: String, xCm: Number, yCm: Number,
            wCm: Number, dCm: Number, hCm: Number, rotationDeg: Number,
            props: Schema.Types.Mixed }],          // 例：{ diameterCm: 30 }
  evaluation: { score: Number, checks: [{ code: String, pass: Boolean, level: String }] },
  version: { type: Number, default: 1 }, createdAt: Date, updatedAt: Date }
// index: shareId unique, { owner: 1, updatedAt: -1 }
```

**users**（未來擴充）
```js
{ email: { type: String, unique: true, lowercase: true }, passwordHash: String,
  displayName: String, hamsters: [{ name: String, species: ObjectId, birthday: Date }],
  checklistProgress: Map,  // key → boolean
  settings: { motion: { enum: ['full','lite','reduced'] }, hammy: Boolean, sound: Boolean },
  createdAt: Date }
```

### 6.4 範例文件（範例，非正式資料）

```jsonc
// 範例：foods
{
  "slug": "grape",
  "name": { "zhTW": "葡萄", "en": "Grape", "aliases": ["提子"] },
  "category": "fruit",
  "safety": "avoid",
  "feedingMethod": "不建議餵食",
  "portion": null,
  "cautions": ["RSPCA 指出葡萄可能對囓齒類有毒", "香港漁護署頁面列為可餵食的水果之一——來源分歧，本站採保守標示"],
  "sourceConflict": { "hasConflict": true, "summary": "RSPCA 不建議；AFCD 列為可餵" },
  "sourceRefs": [{ "source": "<S04 的 ObjectId>" }, { "source": "<S09 的 ObjectId>" }],
  "status": "draft"
}
```
```jsonc
// 範例：hamsterSpecies（黃金鼠，門檻值取自 SOURCES 關鍵數據表）
{
  "slug": "syrian",
  "scientificName": "Mesocricetus auratus",
  "names": { "zhTW": ["黃金鼠", "敘利亞倉鼠"], "en": ["Syrian hamster", "Golden hamster"] },
  "group": "syrian",
  "husbandry": {
    "floorAreaCm2": { "minimum": 5000, "recommended": 10000, "sourceRefs": ["S05","S08","S12"] },
    "beddingDepthCm": { "minimum": 20, "recommended": 25, "sourceRefs": ["S05","S08","S01"] },
    "wheelDiameterCm": { "minimum": 30, "sourceRefs": ["S01"] },
    "cageHeightCm": { "minimum": 50, "sourceRefs": ["S05","S08"] }
  }
}
```
```jsonc
// 範例：healthRules
{
  "code": "RF-DIARRHOEA",
  "title": "腹瀉／尾部濕黏（俗稱濕尾）",
  "isRedFlag": true,
  "conditions": { "any": [ { "field": "stool", "op": "in", "value": ["watery","wetTail"] } ] },
  "urgency": 3,
  "overridesContext": true,
  "factors": ["獸醫資料指出腹瀉可能與細菌感染、突然換食、壓力、腸道寄生蟲等多種因素有關，需由獸醫判斷"],
  "observe": ["是否仍有進食與飲水", "精神狀態"],
  "careTips": ["不要移除飲水", "保持安靜、溫暖、乾淨，盡快就醫"],
  "resources": [{ "type": "vetFinder", "ref": "treatsHamsters=yes" }],
  "sourceRefs": ["S01","S07","S08","S04"]
}
```

### 6.5 REST API（`/api/v1`）

| Method | Endpoint | 說明 | MVP |
|---|---|---|---|
| GET | /health | 服務健康檢查（Render 用） | ✅ |
| GET | /species | 品種列表 | ✅ |
| GET | /species/:slug | 品種詳細與門檻值 | ✅ |
| GET | /articles?category=&species=&q=&sort= | 照護文章列表 | ✅ |
| GET | /articles/:slug | 文章內容（含來源） | ✅ |
| POST | /articles/:slug/view | 瀏覽數 +1（熱門排序） | ✅ |
| GET | /checklist | 準備清單項目 | ✅ |
| GET | /foods?q=&category=&safety=&species=&page=&limit= | 食物搜尋與篩選 | ✅ |
| GET | /foods/:slug | 食物詳細（populate 來源與產品） | ✅ |
| GET | /products?category=&species= | 用品列表 | ✅ |
| GET | /products/:slug | 用品詳細 | ✅ |
| GET | /clinics?county=&district=&treatsHamsters= | 醫院列表 | ✅ |
| GET | /clinics/near?lat=&lng=&km= | 附近醫院（2dsphere） | 時間允許 |
| GET | /health-rules | 規則清單（公開透明） | ✅ |
| POST | /health-check/evaluate | 送出表單，回傳評估結果（不儲存） | ✅ |
| POST | /layouts | 建立配置，回傳 shareId | ✅ |
| GET | /layouts/:shareId | 讀取配置 | ✅ |
| PUT | /layouts/:shareId | 更新（需 editToken 或登入） | ✅ |
| DELETE | /layouts/:shareId | 刪除（需 editToken 或登入） | ✅ |
| POST | /layouts/:shareId/evaluate | 伺服器端評估（與前端同一套純函式） | ✅ |
| GET | /sources | 來源書目 | ✅ |
| GET | /stats | 首頁計數（食物數、文章數、來源數） | ✅ |
| POST | /ai/chat | Hammy AI（伺服器端代理、限流） | 時間允許 |
| POST | /auth/register、/auth/login、GET /auth/me | 帳號 | 時間允許 |

共通：JSON 回應格式 `{ data, meta, error }`；分頁 `page/limit`；輸入以 zod 或 express-validator 驗證；`helmet`、`cors({ origin: CLIENT_ORIGIN })`、`express-rate-limit`；錯誤集中處理中介層。

---

## 7. 專案資料夾架構

```text
hammyguide/
├─ client/                     # Vue 3 + Vite
│  ├─ public/                  # favicon、robots.txt、音效
│  ├─ src/
│  │  ├─ main.js
│  │  ├─ App.vue
│  │  ├─ router/index.js       # 路由 + 頁面切換 hooks
│  │  ├─ stores/               # Pinia：settings, checklist, habitat, foods
│  │  ├─ api/                  # http.js（fetch 封裝）、foods.js、layouts.js…
│  │  ├─ styles/               # tokens.css、base.css、typography.css、utilities.css
│  │  ├─ assets/               # images/、illustrations/（Hammy SVG）、icons/
│  │  ├─ composables/          # useMotionPreference、useScrollReveal、useMagnetic、useToast
│  │  ├─ animations/           # gsap-setup.js、timelines/home-hero.js、transitions.js
│  │  ├─ components/
│  │  │  ├─ base/              # BaseButton, BaseChip, BaseCard, SafetyBadge, Drawer, Toast
│  │  │  ├─ layout/            # AppHeader, AppFooter, NavMenu, SettingsPanel
│  │  │  └─ hammy/             # HammyCharacter, HammyBubble, HammyChat
│  │  ├─ features/             # 依功能模組化，各自含 components/ composables/ utils/
│  │  │  ├─ home/
│  │  │  ├─ care/
│  │  │  ├─ foods/
│  │  │  ├─ health-check/
│  │  │  ├─ habitat/           # geometry.js（碰撞/出界）、evaluate.js、HabitatCanvas.vue、three/（lazy）
│  │  │  ├─ supplies/
│  │  │  ├─ vets/              # VetMap.vue（Leaflet, lazy）
│  │  │  └─ ai/
│  │  └─ views/                # 路由頁面：HomeView.vue、CareView.vue…
│  ├─ index.html
│  └─ vite.config.js
├─ server/                     # Node.js + Express
│  ├─ src/
│  │  ├─ app.js                # express 設定、middleware
│  │  ├─ server.js             # 啟動、連線 MongoDB
│  │  ├─ config/               # env.js（讀取並驗證環境變數）
│  │  ├─ models/               # Source, HamsterSpecies, CareArticle, Food, Product, Clinic, HealthRule, Layout, User
│  │  ├─ routes/               # *.routes.js
│  │  ├─ controllers/
│  │  ├─ services/             # healthEngine.js、habitatEvaluate.js、aiService.js
│  │  ├─ middleware/           # errorHandler, validate, rateLimit
│  │  └─ utils/
│  ├─ seed/                    # 已查證的種子資料 JSON + seed.js
│  └─ tests/                   # healthEngine.test.js、habitatEvaluate.test.js
├─ shared/                     # 前後端共用純函式（habitat geometry / evaluate、規則判斷）
├─ docs/                       # 企劃附件、線框圖、設計參考、動畫規格
├─ .env.example
├─ .gitignore
├─ package.json                # npm workspaces: client, server, shared
├─ README.md  PROPOSAL.md  DEVELOPMENT.md  AI_LOG.md  SOURCES.md
└─ render.yaml                 # Render Blueprint（規劃中）
```

---

## 8. 階段性開發計畫

> 期末繳交日期尚未提供（見第 15 章），以下以「週」為單位、共 8 週規劃；若時程只剩 4–5 週，採下方「壓縮版」。每階段結束有**檢查點**，未通過不進入下一階段。

| 階段 | 週次 | 內容 | 交付物 | 檢查點 |
|---|---|---|---|---|
| **P1 企劃** | W0（本週） | 企劃書、架構、規格、設計規範、資料庫、資料夾、計畫、來源初查 | 本 repo 文件 | ✅ 使用者確認企劃（**目前停在這裡**） |
| **P2 視覺設計** | W1 | Figma Foundations、元件庫、Hammy 角色設計、首頁＋配置器高保真（三尺寸）、照片授權蒐集 | Figma 連結、角色 SVG、照片授權表 | 使用者確認介面設計 |
| **P3 內容與資料** | W1–W2（與 P2 並行） | 依 SOURCES 撰寫 10 章指南、建立 ≥40 筆食物（每筆有來源）、健康規則 ≥12 條、用品類型卡 9 類、醫院資料（決定範圍後查證） | server/seed/*.json | 每筆資料有 sourceRefs；抽查 10 筆對照原文 |
| **P4 後端** | W2 | Express 架構、Mongoose models、全部 MVP API、種子匯入、健康規則引擎與配置評估單元測試 | server/、Postman/Thunder 集合 | 測試全綠；/api/v1/health 在 Render 上可用 |
| **P5 前端核心** | W3–W4 | Vue 專案、tokens、共用元件、路由、首頁、指南＋清單、飲食百科、健康評估、用品、醫院列表、RWD | client/ | 四種寬度無破版；所有表單／搜尋可用 |
| **P6 空間配置器** | W4–W5 | 2D 編輯器、碰撞／出界、評估、儲存／載入／分享、復原重做 | features/habitat | geometry 單元測試；手機可操作 |
| **P7 動畫與互動** | W5–W6 | 依動畫規格實作 G/H/C/F/HC/HB 優先項；減少動態／角色開關；效能調校 | — | Lighthouse 行動 Perf ≥85、A11y ≥95；reduced-motion 檢查 |
| **P8 部署與文件** | W6 | Render 部署、GitHub README、使用說明、DEVELOPMENT/AI_LOG 更新、展示腳本 | 網址、repo 連結 | 正式網址全功能走查 |
| **P9 加分項** | W7–W8 | 依序：Leaflet 地圖 → Hammy AI → Three.js 3D 預覽 → 帳號 | — | 每項獨立分支，未完成就標「規劃中」不合併 |

**壓縮版（4–5 週）**：W1 設計＋資料、W2 後端＋前端骨架、W3 頁面＋配置器、W4 動畫＋部署、W5 緩衝與加分（只做 Leaflet）。

---

## 9. 動畫與互動計畫（摘要）

完整逐頁規格（觸發、函式庫、時間曲線、手機與減少動態備案、效能預算）見 **[docs/animation-interaction-spec.md](./docs/animation-interaction-spec.md)**。重點：

- **分工**：ScrollTrigger 負責滾動視差／scrub／pin；GSAP Draggable 負責配置器與貼紙拖曳；Vue Transition 負責頁面切換與列表；CSS 負責 hover／press／眨眼。
- **互動按鈕強化**：磁吸 CTA、按壓 squish＋漣漪、3D tilt 卡、可翻面食物卡、可拖曳 chip 與貼紙、計數器、互動色票、Hammy 點擊反應、可選音效（預設關）。
- **三段動態模式**：完整／精簡／減少動態（自動跟隨 `prefers-reduced-motion`），另有「Hammy 角色動畫」與「音效」獨立開關。
- **健康頁刻意收斂**：不使用彩帶與俏皮反應，避免淡化風險訊息。
- **效能預算**：只動 transform/opacity、Three.js 與 Leaflet 動態載入、LCP < 2.5s、CLS < 0.1。

---

## 10. 空間配置器邏輯設計

### 10.1 座標與單位

- 內部一律以 **公分（cm）** 儲存；畫面比例 `scale = 畫布寬(px) / 籠長(cm)`，顯示比例尺（例如「10 cm」刻度）。
- 物件模型：`{ type, xCm, yCm（中心點）, wCm, dCm, hCm, rotationDeg, layer }`；`layer` 分為 **object**（實體物件，互相不可重疊）與 **zone**（墊料深挖區、探索覓食區，可與物件重疊但 zone 之間不重疊）。
- 預設尺寸為可編輯的「示意值」，使用者應輸入自己用品的實際尺寸（介面提示），不宣稱為市售標準尺寸。

### 10.2 幾何檢查（`shared/habitat/geometry.js`，前後端共用、可單元測試）

1. **旋轉矩形頂點**：由中心點、寬深、角度算出 4 個頂點。
2. **出界檢查**：所有頂點須滿足 `0 ≤ x ≤ L` 且 `0 ≤ y ≤ W`；圓形物件（跑輪俯視仍視為矩形：直徑 × 寬度）。
3. **重疊檢查**：兩個旋轉矩形以 **分離軸定理（SAT）** 判斷；容許 0.5cm 誤差避免貼邊誤判；先以 AABB 粗篩提升效能。
4. **剩餘平面空間**：以 1cm 網格點陣化（籠子 100×50 只有 5,000 格，計算量小），剩餘 = 總格數 − 被 object 覆蓋的格數；同時回報「最大連續空地」（flood fill），用於提示是否有足夠的奔跑／挖掘空地。
5. **高度檢查**：物件高度（例如跑輪直徑）與籠高比較；墊料深度 < 籠高。

### 10.3 空間評估（不只看剩餘面積）

門檻值存在 `hamsterSpecies.husbandry`，每項都附來源；**來源分歧時同時顯示各來源數值**。目前已查證的參考值（詳見 SOURCES.md）：

| 檢查 | 判斷方式 | 參考依據 |
|---|---|---|
| 底面積 | 分級：< 600 cm² 低於臺北市指南最低值 → 🔴；600 ~ < 5,000 → 🟠「低於多個動物福利組織建議」；≥ 5,000（100×50）→ 🟢；≥ 10,000 → 🟢「研究顯示更佳」（黃金鼠） | 臺北市動保處 600 cm² [S10]；TVT／Blue Cross／PDSA 100×50 cm [S08][S05][S01]；Fischer et al. 2007 10,000 cm² [S12]；台灣愛鼠協會 侏儒 ≥1,500／黃金鼠 ≥2,400 cm² [S11] |
| 墊料深度 | < 20 → 🟠／🔴；≥ 20 🟢；≥ 25 附 PDSA 說明；顯示 MSD「40–80cm 有助福利」 | [S05][S08] 20cm；[S01] 25cm；[S06] 40–80cm；[S11] ≥4、佳 ≥10cm |
| 籠高 | ≥ 50cm 🟢；且須 > 墊料深度＋物件高度 | [S05][S08] |
| 跑輪直徑 | 黃金鼠 ≥ 30cm、侏儒倉鼠 ≥ 20cm（PDSA）；另列 TVT 黃金鼠 > 25cm；勾選「實心跑面／封閉背板」 | [S01][S08][S05]；[S11] 列較低值 17／21cm |
| 躲避處 | ≥ 1 必要；建議多個躲避／隧道結構 | TVT「多個躲藏處」[S08]；台北市指南 [S10] |
| 沙浴 | 有沙盆 → 🟢；無 → 提示 | TVT（黃金鼠）[S08]；[S11] |
| 水與食物 | 必須各 ≥ 1；建議飲水口低、食盆不被墊料掩埋 | [S04][S06][S08] |
| 深挖區 | 有 zone → 🟢；無 → 提示；**不給百分比門檻（無可靠來源）** | [S01][S06] |
| 覓食區 | 建議散放食物或埋入墊料 | PDSA [S01] |
| 物件問題 | 任何重疊／出界 → 必須修正才能「完成配置」 | — |
| 不建議物件 | 選用「塑膠管道系統」「倉鼠球」時提示 | Blue Cross、TVT [S05][S08] |

- **總分**：各項以「必要／建議」加權計算 0–100 分，權重為本專題的設計決定（非科學數值），會在介面上註明。
- **品種差異**：侏儒倉鼠的底面積目前缺乏與黃金鼠同等級的研究數值，介面顯示「侏儒倉鼠：多數組織未另訂較小標準，Blue Cross 對所有倉鼠建議 100×50cm」[S05]。

---

## 11. 健康評估規則引擎設計

### 11.1 原則

1. **不診斷、不開藥、不取代獸醫**：輸出只有「可能相關因素（來源列出的常見原因）」「觀察項目」「基本照護」「就醫急迫程度」「醫療資源」。資料庫中不儲存任何藥名或劑量（即使來源如 LafeberVet 有寫，也不採用）。
2. **紅旗優先且不可被降級**：紅旗規則 `overridesContext: true`；「剛到新環境」「換飼料」只能**增加**相關因素說明，不能降低急迫程度。
3. **保守**：多個規則命中時取最高急迫程度；不確定的輸入（「不知道」）不會降低等級。
4. **透明**：結果列出命中的規則與來源；規則清單公開在 /health-check 頁尾。

### 11.2 急迫程度

| 等級 | 名稱 | 顯示文字 |
|---|---|---|
| 3 | 緊急 | 請立即聯繫能診治倉鼠的獸醫，並在出發前先電話確認 |
| 2 | 盡快就醫 | 請盡快預約能診治倉鼠的獸醫 |
| 1 | 觀察 | 請持續觀察並記錄；狀況有任何變化或出現警訊，請聯繫獸醫 |
| 0 | 未發現警訊 | 目前輸入未觸發警訊，但這不代表健康；如有疑慮請諮詢獸醫 |

### 11.3 初版規則（皆需來源，內容於 P3 再逐條審查）

| Code | 條件 | 等級 | 依據 |
|---|---|---|---|
| RF-DIARRHOEA | 水樣腹瀉、軟便、尾部濕黏或髒污 | 3 | PDSA 濕尾 [S01]；TVT：腹瀉勿移除飲水、立即就醫 [S08]；RSPCA：糞便變濕、後軀髒污應立即聯繫獸醫 [S04]；LafeberVet [S07] |
| RF-LETHARGY | 明顯精神不振、反應差、蜷縮不動 | 3 | PDSA 將精神不振列為濕尾與呼吸問題症狀 [S01] |
| RF-BREATHING | 呼吸困難、呼吸有聲、張口呼吸 | 3 | PDSA 呼吸問題 [S01] |
| RF-BLEEDING | 出血、開放性傷口 | 3 | PDSA 傷口應聯繫獸醫 [S01] |
| RF-EYE | 眼球突出 | 3 | PDSA：眼球脫出屬緊急 [S01] |
| RF-NOT-EATING | 完全不吃 | 3 | RSPCA：食量減少應立即聯繫獸醫 [S04] |
| R-EATING-LESS | 食量減少 | 2 | [S04]；香港漁護署：進食異常盡快看獸醫 [S09] |
| R-SWELLING | 腫塊、腫脹（可能膿腫或腫瘤） | 2 | PDSA [S01] |
| R-TEETH | 牙齒過長、流口水、進食困難 | 2 | PDSA [S01]；[S09] |
| R-WEIGHT-LOSS | 體重明顯下降 | 2 | PDSA（牙齒問題、腫瘤等相關）[S01] |
| R-FUR-LOSS | 掉毛、皮膚異常 | 2 | PDSA 列出多種原因需獸醫判斷 [S01] |
| R-COLD | 環境偏冷且倉鼠冰冷、反應遲鈍 | 3 | PDSA：過冷可能進入危險的 torpor 狀態 [S01] |
| R-NAILS | 指甲過長 | 1 | PDSA [S01] |
| C-NEW-HOME | 最近剛到新環境（且無其他症狀） | 1 | 香港漁護署：給予數天適應 [S09]；**不得用來解釋任何紅旗** |
| C-DIET-CHANGE | 最近換飼料（且無其他症狀） | 1 | RSPCA：避免突然改變飲食 [S04]；TVT [S08] |

另外：PDSA 指出「發現行為或外觀改變時應立即聯繫獸醫」[S01]，因此等級 0／1 的文字也會保留「如有疑慮請聯繫獸醫」。

### 11.4 流程

```mermaid
flowchart TD
  A[使用者填表] --> B{任何紅旗？}
  B -- 是 --> C[等級 3：緊急<br/>顯示紅色警示 + 醫院查詢]
  B -- 否 --> D[計算其餘規則的最高等級]
  D --> E[附加情境說明：新環境／換飼料<br/>只增加說明，不降級]
  C --> F[結果頁：因素・觀察・照護・急迫程度・資源・來源・免責]
  E --> F
```

### 11.5 免責聲明（每頁固定顯示）

> 本評估僅依你輸入的資訊與公開的獸醫／動物福利資料提供**初步風險提醒**，不是診斷，也不提供任何藥物建議，不能取代獸醫診療。倉鼠體型小、病程可能進展很快，有疑慮請盡快聯繫能診治倉鼠的獸醫。

---

## 12. Hammy AI 設計

### 12.1 角色

- 名字：Hammy；黃金鼠外型（米白＋焦糖毛色）的 2D SVG 角色。
- 個性：可愛、親切、活潑、偶爾調皮、喜歡鼓勵使用者；第一人稱「我」。
- 語氣範例：「我剛搬到新家的時候也會有點緊張喔！可以先給我一些安靜的時間，讓我慢慢熟悉環境。」
- **健康模式**：問題涉及症狀時，語氣轉為冷靜清楚，先給風險提醒，再給資訊；不開玩笑。

### 12.2 架構（時間允許才實作）

```mermaid
sequenceDiagram
  participant U as 使用者
  participant V as Vue（HammyChat）
  participant S as Express /api/v1/ai/chat
  participant DB as MongoDB（已查證內容）
  participant L as AI 供應商
  U->>V: 輸入問題
  V->>S: POST {message, species}
  S->>S: 限流、長度檢查、分類（健康／飲食／一般）
  S->>DB: 檢索 careArticles / foods / healthRules（文字索引或向量檢索）
  DB-->>S: Top-k 片段＋來源代碼
  S->>L: System prompt（角色＋安全規則）＋檢索內容＋問題
  L-->>S: 回答
  S->>S: 後處理：過濾藥名／劑量、健康類補就醫提醒、附來源
  S-->>V: {answer, sources[], urgencyHint}
```

### 12.3 安全規則（寫入 system prompt＋後處理雙重保險）

1. 只根據提供的網站資料回答；資料沒有的內容要說「我還不確定，建議查看來源或詢問獸醫」，**不可為了角色而捏造**。
2. 不診斷、不提供藥物或劑量；健康問題一律附上就醫提醒；出現紅旗關鍵字（腹瀉、濕尾、出血、呼吸困難、不吃、精神不振…）時直接回覆緊急提醒並連到 /vets。
3. 每個回答附來源代碼（S01…）。
4. API Key 只存在 Render 後台環境變數；前端永不接觸；設定 `AI_RATE_LIMIT_PER_MIN` 與每日上限避免費用失控。
5. 不儲存使用者個資；對話紀錄只在瀏覽器（sessionStorage）。
6. 準備 30 題測試題（含 10 題健康紅旗）驗收回答品質。

### 12.4 MVP 替代方案

AI 未啟用時，Hammy 提供「快速提問」按鈕，答案直接取自資料庫已查證內容（非生成），並標示「Hammy AI 即時問答：規劃中」。

---

## 13. 風險與對策

| 風險 | 影響 | 對策 |
|---|---|---|
| 照護資料錯誤或捏造 | 傷害動物、專題可信度 | 每筆資料必附來源、來源分歧時保守處理、無來源顯示灰色 |
| 醫院資料過時或錯誤 | 使用者白跑一趟、延誤就醫 | 只收錄查證過的資料並標示查證日期；常駐「就醫前先電話確認」 |
| 照片授權不明 | 著作權問題 | 只用可確認授權的照片並記錄 credit；否則自拍或插畫 |
| 時程不足 | 功能做不完 | MVP 優先、加分項獨立分支、檢查點制度 |
| 動畫過多影響效能 | 手機卡頓、無障礙問題 | 效能預算、三段動態模式、實機測試 |
| Render 免費方案休眠 | 展示時首次載入慢 | 展示前先喚醒；前端載入動畫與重試 |
| AI 產生錯誤健康建議 | 安全風險 | RAG＋安全規則＋後處理＋測試題；未通過不上線 |
| API Key 外洩 | 費用、帳號安全 | 只放後端環境變數；.env 列入 .gitignore；GitHub secret scanning |
| 配置器在手機難操作 | 核心功能失效 | 點選＋按鈕移動備案、放大縮放、觸控熱區 ≥44px |

---

## 14. 無障礙設計

- 色彩對比依 4.2 節計算結果使用；狀態用「顏色＋文字＋圖示」三重編碼。
- 全站鍵盤可操作；配置器支援方向鍵移動、R 旋轉、Delete 刪除，並有 `aria-live` 宣告（「跑輪已移到 X 30cm、Y 12cm，與水壺重疊」）。
- 表單：每個欄位有 label、錯誤訊息與 `aria-describedby`；健康評估分步驟並可返回修改。
- 圖片皆有 alt；裝飾插畫 `alt=""`；Hammy 動畫可暫停／關閉。
- 支援 `prefers-reduced-motion`、文字放大至 200% 不破版、觸控目標 ≥ 44×44px。
- 語言標記 `<html lang="zh-Hant-TW">`；英文 kicker 加 `lang="en"`。

---

## 15. 需要確認的決策

1. **期末繳交日期與展示形式** → 決定採 8 週或壓縮版計畫。
2. **是否實際製作 Figma 檔**（使用誰的 Figma 帳號），或以本文件＋線框圖＋程式內 Storybook 式頁面替代。
3. **GitHub 帳號／repo 名稱**、公開或私人。
4. **Render 與 MongoDB Atlas 帳號**（免費方案即可，需由你本人註冊）。
5. **AI 供應商**（OpenAI／Google Gemini／Anthropic 等）與是否願意承擔少量 API 費用；或期末只做 MVP 替代方案。
6. **動物醫院收錄範圍**（例如先做雙北），以及是否接受以電話逐筆確認。
7. **照片來源**：參考圖中「zapovednik96」照片需找到原始授權；或改用自行拍攝。
8. **Hammy 角色**：自己繪製（建議，符合多媒體設計專題）或委託／使用授權素材。
9. **品種範圍**：MVP 是否只深入做「黃金鼠＋侏儒倉鼠（一線／三線／老公公）」，中國倉鼠列為一般資訊。
10. **來源分歧的處理原則**：本企劃預設「採保守等級並揭露分歧」，請確認。
