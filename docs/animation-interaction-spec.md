# 動畫與互動規格 Animation & Interaction Spec

> 狀態：規劃中（Phase 1 規格）。使用者要求「動畫多一點、互動按鈕多一點」，本文件將其具體化為可實作、可驗收的清單。
> 原則：**多，但不吵**——每個動畫都要有目的（回饋、引導、愉悅），不可阻礙閱讀、操作或離開網站。

## 0. 全域規則

### 0.1 函式庫分工

| 類型 | 使用 | 理由 |
|---|---|---|
| 滾動驅動（視差、scrub、pin） | GSAP + ScrollTrigger | 時間軸精準、可 scrub |
| 拖曳（配置器、貼紙、可拖 chip） | GSAP Draggable（+ InertiaPlugin 若可用） | 支援觸控、邊界、旋轉；GSAP 外掛目前已免費提供 |
| 分頁切換、列表進出、展開收合 | Vue `<Transition>` / `<TransitionGroup>` + GSAP hooks | 與 Vue 元件生命週期整合 |
| 微互動（hover、press、眨眼迴圈） | CSS transition / @keyframes | 最輕量、由 GPU 合成 |
| 慶祝彩帶 | canvas-confetti（輕量）或自寫 GSAP 粒子 | 待 Phase 3 評估 |
| 3D | Three.js（時間允許） | — |

### 0.2 時間與曲線 Token

| Token | 值 | 用途 |
|---|---|---|
| `--dur-instant` | 100ms | 按壓回饋 |
| `--dur-fast` | 180ms | hover、顏色 |
| `--dur-base` | 320ms | 卡片、展開 |
| `--dur-slow` | 600ms | 區塊進場 |
| `--dur-hero` | 900–1200ms | 首頁開場 |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` / GSAP `power3.out` | 進場 |
| `--ease-spring` | GSAP `elastic.out(1, 0.5)` / `back.out(1.7)` | 彈性回饋 |
| `--ease-inout` | GSAP `power2.inOut` | 頁面切換 |
| Stagger | 0.06–0.1s | 列表、卡片群 |

### 0.3 三種動態模式（使用者可在設定面板切換，存在 localStorage）

| 模式 | 觸發 | 行為 |
|---|---|---|
| **完整**（預設） | — | 全部動畫 |
| **精簡** | 使用者手動選擇；或偵測 `navigator.hardwareConcurrency <= 4` 時建議 | 關閉視差、粒子、tilt；保留淡入與按壓回饋 |
| **減少動態** | `prefers-reduced-motion: reduce` 自動套用，或手動 | 所有位移／縮放動畫改為 ≤150ms 透明度變化或直接呈現；ScrollTrigger 不 scrub、不 pin；彩帶改為靜態貼紙＋文字；Hammy 靜止 |

另外獨立開關：**「Hammy 角色動畫」**（關閉後角色只在 AI 入口按鈕顯示靜態頭像）與 **「音效」**（預設關閉，見 `0.5）。

實作：`useMotionPreference()` composable 回傳 `mode`，所有動畫元件透過 `gsap.matchMedia()` 與此狀態決定建立哪些 tween；切換時 `ctx.revert()` 清除。

### 0.4 手機（觸控）通則

- 沒有 hover：hover 效果改為 `:active` 按壓回饋或首次進入視窗時播放一次。
- tilt 卡片 → 停用（避免與捲動衝突）；磁吸按鈕 → 停用。
- 視差位移幅度減半；pin 區段縮短或改為一般堆疊。
- 拖曳物件觸控熱區 ≥ 44×44px；長按 300ms 進入拖曳，避免誤觸捲動。

### 0.5 音效（選配，預設關閉）

- 頁首設定面板中「🔈 音效」切換，預設 **關**，遵守瀏覽器自動播放政策（第一次使用者互動後才可能播放）。
- 音效清單：按鈕「啾」、完成清單「叮」、配置完成「歡呼」、食物卡翻面「翻頁」。每個 ≤ 20KB（OGG/MP3），使用 Web Audio API 預先解碼。
- 素材必須為 CC0 或自製，記錄於 SOURCES.md「素材授權」。

### 0.6 效能預算

| 指標 | 目標 |
|---|---|
| 首頁 LCP（4G 手機模擬） | < 2.5s |
| CLS | < 0.1（所有照片指定寬高或 aspect-ratio） |
| INP | < 200ms |
| 動畫 FPS | 60fps 目標；中階手機不低於 50fps |
| 動畫屬性 | 只動 `transform`、`opacity`（必要時 `filter` 限少量）；不動 width/height/top/left |
| 首頁 JS（gzip） | 初始 ≤ 180KB；GSAP core + ScrollTrigger 約 45–50KB（以實際 build 為準） |
| Three.js | 只在配置器 3D 分頁動態 import（lazy），不進首頁 bundle |
| Leaflet | 只在 Vet Finder 動態 import |
| 圖片 | AVIF/WebP + `srcset`；Hero ≤ 200KB；其餘 ≤ 120KB；`loading="lazy"`（Hero 除外並 `fetchpriority="high"`） |
| 同時進行的 ScrollTrigger | 每頁 ≤ 15 個；離開頁面時 `ScrollTrigger.killAll()` 或 context revert |
| 字型 | Google Fonts CJK 以 unicode-range 分片載入，`font-display: swap` |
| 粒子 | 彩帶 ≤ 120 顆、≤ 2.5s 後移除 DOM／canvas |

### 0.7 無障礙底線

- 所有互動元件可用鍵盤操作（Tab／Enter／Space／方向鍵），focus 外框清楚（3px #8A5535 外框＋2px offset）。
- 動畫不得造成閃爍（每秒 > 3 次）。
- 任何自動播放 > 5 秒的動態（如 Hammy 閒晃）提供暫停（WCAG 2.2.2）。
- 動畫不傳遞唯一資訊：例如碰撞警示除了紅色抖動，也要有文字與圖示。

---

## 1. 全站共用互動元件

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| G1 | **載入動畫**：Hammy 在跑輪上跑、進度百分比 | 首次載入、資料 API 等待 > 400ms | CSS keyframes（SVG）| 跑輪 0.8s linear 迴圈 | 同 | 改為靜態 Hammy + 「載入中…」文字 |
| G2 | **頁面切換**：舊頁淡出下移 12px → 新頁由下淡入；Hammy 從右下角「跑過」畫面 | 路由變更 | Vue `<Transition mode="out-in">` + GSAP | 出 220ms power2.in；入 380ms power3.out | Hammy 跑過改為縮小版 | 只做 150ms 淡入淡出，無 Hammy |
| G3 | **磁吸按鈕**（主要 CTA） | 滑鼠進入按鈕 80px 範圍 | GSAP quickTo | 位移 ≤ 8px，0.3s power3.out；離開 elastic.out(1,0.4) 回彈 | 停用 | 停用 |
| G4 | **按壓 Squish＋漣漪** | pointerdown／pointerup | CSS transform + ::after 漣漪 | scale 0.94，100ms；放開 back.out 回 1.0，250ms | 保留（主要回饋）| 只改變底色，無縮放與漣漪 |
| G5 | **Hover 浮起** 卡片 | hover／focus-visible | CSS | translateY(-6px)、陰影加深，180ms | 改為 :active 下沉 2px | 只改陰影 |
| G6 | **3D Tilt 卡片**（首頁入口卡、用品卡） | 滑鼠移動 | GSAP quickTo（rotateX/Y ≤ 6°）+ 光澤層 | 0.4s power2.out | 停用 | 停用 |
| G7 | **捲動進場**：標題逐字/逐行浮現、卡片 stagger | 元素進入視窗 80% | ScrollTrigger + SplitText（若授權可用；否則自行以 span 切字）| 600ms power3.out，stagger 0.06 | 位移減半 | 直接顯示 |
| G8 | **平滑滾動** | 全站 | CSS `scroll-behavior: smooth`（錨點）；不使用劫持滾動的套件 | — | 同 | `scroll-behavior: auto` |
| G9 | **回到頂端** 按鈕：Hammy 抱著箭頭 | 捲動 > 1.5 個螢幕 | CSS + GSAP | 出現 back.out 300ms；點擊時 Hammy 往上跳 | 同 | 無跳躍 |
| G10 | **Toast 回饋**（已儲存、已複製） | 動作完成 | Vue TransitionGroup | 入 280ms back.out、停 2.5s、出 200ms | 底部置中 | 淡入淡出 |
| G11 | **Hammy 浮動角色**：眨眼、呼吸、看向游標、被點擊時反應（害羞捂臉／翻滾／吐出瓜子），閒置 60s 躲進小屋 | 時間、pointermove、click、idle | CSS keyframes（眨眼 4–6s 隨機）+ GSAP | 反應動畫 ≤ 1.2s | 固定在右下角縮小 64px，不跟隨視線 | 靜態圖像；仍可點開 AI |
| G12 | **設定面板**（動態模式、角色、音效） | 點擊齒輪 | Vue Transition（側滑）| 320ms | 底部抽屜 | 淡入 |
| G13 | **可拖曳的 Hammy 貼紙** | 使用者完成任務後獲得貼紙，可拖曳到「我的貼紙板」 | GSAP Draggable | 放下時 back.out 彈跳 | 長按拖曳 | 點擊放置，無彈跳 |

**Hammy 角色限制**：永遠不覆蓋主要內容與按鈕（z-index 在內容之下的固定安全區，或在偵測到與互動元素重疊時自動移位）；可一鍵關閉；不攔截返回鍵／離開頁面。

---

## 2. 首頁 Home

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| H1 | **開場序列**：照片圓角遮罩展開 → kicker 打字 → 主標逐字彈出 → 副標淡入 → 兩顆 CTA 彈出 | 首次進入 | GSAP timeline | 總長 ≤ 1.6s；可被任何捲動／點擊立即跳至結尾 | 同，總長 ≤ 1.2s | 直接呈現最終畫面 |
| H2 | **捲動 scrub：倉鼠從躲避屋探頭**——Hero 照片分層（背景墊料／小屋／倉鼠去背層／前景木屑）；向下捲動時倉鼠層上移探頭、Hammy 插畫從小屋屋頂冒出揮手 | 捲動 Hero 區 0–100% | ScrollTrigger（scrub: 0.6，pin Hero 約 60vh）| — | 不 pin；只做 1 次探頭動畫（進入時播放） | 顯示探頭完成狀態的靜態圖 |
| H3 | **視差層**：瓜子、葉子、木屑小插畫以不同速度漂浮 | 捲動 | ScrollTrigger（y: -10%～-40%）| scrub | 層數減為 2 | 靜止 |
| H4 | **CTA 磁吸＋squish**（開始飼養指南／打造我的鼠窩） | hover／press | G3＋G4 | — | 只有 G4 | 只有底色變化 |
| H5 | **「今天想了解什麼？」入口卡**：stagger 進場、tilt、hover 時照片放大 1.05、卡上 Hammy 小手探出 | 進入視窗、hover | ScrollTrigger + G6 | 進場 stagger 0.08 | 進場；按壓下沉 | 直接顯示 |
| H6 | **AI 小倉鼠介紹**：Hammy 對話泡泡逐句出現（打字機效果），點「再說一句」換一則經查證的小知識 | 進入視窗、點擊 | GSAP TextPlugin 或自寫 | 每字 25ms，最多 1.5s | 同 | 整句直接出現 |
| H7 | **常見飲食問題**：「可以吃嗎？」快問卡（例如葡萄、蘋果、葵花籽），點擊翻面顯示安全等級顏色與一句結論＋來源 | 點擊 | CSS 3D flip（rotateY 180°）| 500ms power2.inOut | 同 | 直接切換內容（淡入）|
| H8 | **健康評估快速入口**：三步驟小插圖依序點亮 | 進入視窗 | ScrollTrigger | stagger 0.2 | 同 | 靜態 |
| H9 | **配置器展示**：迷你配置器，可實際拖曳 3 個物件（跑輪、小屋、沙盆）；放到推薦位置時亮綠勾 | 拖曳 | GSAP Draggable | 放下 back.out 250ms | 觸控拖曳 | 點選後以按鈕移動 |
| H10 | **熱門飼養知識**：水平捲動卡片列，桌機可拖曳甩動 | 拖曳／捲動 | CSS scroll-snap + Draggable（桌機） | inertia | 原生橫向捲動 | 原生捲動 |
| H11 | **網站特色數字**：例如「8 大功能」「N 筆已查證食物」「N 篇來源」計數動畫（數字取自 API 真實數量） | 進入視窗 | GSAP（snap: 1） | 1.2s power1.out | 同 | 直接顯示數字 |
| H12 | **互動色票**（設計理念）：點色票複製色碼、色票彈跳、Toast「已複製 #A66B45」；長按顯示中文色名與用途 | 點擊 | CSS + G10 | 250ms back.out | 同 | 無彈跳 |
| H13 | **頁尾**：Hammy 在頁尾小屋入睡（Zzz 漂浮） | 捲到底 | CSS keyframes | 3s 迴圈 | 同 | 靜態 |

## 3. 新手飼養指南 Care Guide

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| C1 | **章節進度條＋側邊目錄**，目前章節高亮、Hammy 小頭像沿進度條移動 | 捲動 | ScrollTrigger | scrub | 頂部細進度條＋可收合目錄 | 進度條無 Hammy 移動 |
| C2 | **品種切換 Segmented control**（黃金鼠／侏儒倉鼠／老公公／一線鼠），切換時內容以 crossfade、指示膠囊滑動 | 點擊 | Vue Transition + GSAP Flip | 320ms | 橫向可捲動 | 直接切換 |
| C3 | **手風琴展開**（資訊逐步展開） | 點擊 | GSAP height auto | 320ms power2.out | 同 | 無動畫展開 |
| C4 | **可勾選準備清單**：勾選時勾勾描線動畫、項目卡片 squish、進度環增加；完成 100% 觸發 confetti＋Hammy 跳躍＋獲得貼紙 | 勾選 | CSS stroke-dashoffset + GSAP | 勾勾 300ms；進度環 600ms | 同 | 勾勾直接出現；慶祝改為靜態貼紙與文字 |
| C5 | **「迷思 vs 事實」翻牌** 常見錯誤觀念 | 點擊 | CSS flip | 500ms | 同 | 淡入切換 |
| C6 | **溫濕度互動滑桿**：拖動溫度，Hammy 表情改變（舒適／太熱／太冷），並顯示來源範圍 | 拖動 | Vue reactive + CSS | 即時 | 同 | 同（無表情動畫，只文字） |

## 4. 飲食百科 Food Library

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| F1 | **搜尋即時篩選**：輸入時結果以 FLIP 動畫重新排列 | 輸入（debounce 200ms） | Vue TransitionGroup + GSAP Flip | 350ms power2.out | 同 | 直接更新 |
| F2 | **分類 chip**：選中 chip 彈跳、底色滑入；可多選 | 點擊 | CSS + GSAP | back.out 250ms | 橫向捲動 chip | 無彈跳 |
| F3 | **安全等級圖例**（綠／橘／紅／灰）可點擊篩選，點擊時色點脈動一次 | 點擊 | CSS | 400ms | 同 | 無脈動 |
| F4 | **食物卡翻面**：正面照片＋名稱＋安全色帶；背面一句結論＋份量（有依據時）＋來源數 | 點擊「翻面」或卡片 | CSS 3D flip | 500ms | 同 | 內容淡入切換 |
| F5 | **詳細資訊抽屜** | 點「看詳細」 | Vue Transition（右側滑入／手機底部抽屜） | 320ms | 底部抽屜可下滑關閉 | 淡入 |
| F6 | **「Hammy 可以吃嗎？」問答**：Hammy 依安全等級做出表情（綠：開心啃、橘：猶豫、紅：搖頭打叉、灰：歪頭問號） | 開啟詳細 | CSS sprite / SVG | 800ms | 同 | 靜態表情 |
| F7 | **空結果狀態**：Hammy 翻找墊料動畫＋建議關鍵字 | 無結果 | CSS | 迴圈 2s | 同 | 靜態 |

## 5. 健康評估 Health Check

> 健康相關頁面的動畫**刻意收斂**：不使用彩帶、不做俏皮反應，避免淡化風險訊息。

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| HC1 | **分步表單**（Stepper），步驟切換左右滑動、步驟點填色 | 下一步／上一步 | Vue Transition | 300ms | 全螢幕單步 | 淡入 |
| HC2 | **大型選項卡**（例如活動力：正常／略低／明顯不振）選中時 squish＋勾選 | 點擊 | G4 | — | 同 | 底色變化 |
| HC3 | **警訊即時提示**：一旦勾選紅旗症狀，頁首立即滑下紅色警示條「請儘速聯繫能診治倉鼠的獸醫」並提供「前往動物醫院查詢」按鈕 | 勾選紅旗 | Vue Transition | 250ms（不閃爍） | 固定頂部 | 直接出現 |
| HC4 | **結果頁**：急迫程度量表（4 級）指針移至對應等級；各區塊依序展開 | 送出 | GSAP | 800ms power2.out | 同 | 直接顯示 |
| HC5 | 結果頁「列印／存成圖片給獸醫看」按鈕 | 點擊 | — | — | 同 | — |

## 6. 空間配置器 Habitat Builder

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| HB1 | **籠子尺寸輸入**：數字變動時籠子外框以彈性動畫縮放、比例尺更新 | 輸入 | GSAP | 400ms elastic.out(1,0.6) | 同 | 直接更新 |
| HB2 | **從用品抽屜拖入物件** | 拖曳 | GSAP Draggable | 放下 back.out 250ms，落地陰影 | 點選物件 → 放在籠子中央 → 再拖曳 | 同，無彈跳 |
| HB3 | **拖曳中吸附格線（1cm／5cm 可切換）**、顯示即時座標與尺寸 | 拖曳 | Draggable `liveSnap` | — | 同 | 同 |
| HB4 | **旋轉**：旋轉把手拖動或按鈕 ±90°/±15° | 拖曳／點擊 | Draggable type:rotation | 250ms | 只用按鈕 | 無過渡 |
| HB5 | **碰撞／出界警示**：物件外框變紅、輕微左右抖動 2 次＋文字與 ⚠ 圖示 | 狀態變化 | GSAP | 300ms | 同 | 不抖動，只變色＋文字 |
| HB6 | **空間評分儀表**：分數與子項目進度條動畫 | 配置改變 | GSAP | 600ms | 同 | 直接顯示 |
| HB7 | **復原／重做**（Ctrl+Z／Ctrl+Shift+Z） | 鍵盤、按鈕 | Pinia history | 200ms | 按鈕 | 無過渡 |
| HB8 | **完成配置慶祝**：所有必要項目通過時 confetti＋Hammy 在籠內跳躍並跑跑輪 | 評估全綠 | canvas-confetti + GSAP | ≤ 2.5s | 粒子 60 顆 | 靜態貼紙＋文字「配置完成！」 |
| HB9 | **2D ↔ 3D 切換**（時間允許）：鏡頭從俯視旋轉到 45° | 點擊 | Three.js + GSAP 鏡頭補間 | 1s power2.inOut | 低解析度 | 直接切換 |

## 7. 用品推薦 Supplies

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| S1 | 分類 tab 切換＋指示條滑動 | 點擊 | GSAP Flip | 300ms | 橫向捲動 | 直接 |
| S2 | 用品卡 tilt＋hover 顯示「選購重點」 | hover | G6 | — | 點擊展開 | 直接顯示 |
| S3 | **「這個適合我的倉鼠嗎？」小檢查器**：選品種 → 卡片上顯示 ✓／⚠（例如跑輪直徑是否達該品種建議） | 選擇 | Vue + CSS | 250ms | 同 | 無動畫 |
| S4 | **比較抽屜**：最多 3 項拖入比較 | 拖曳或點「加入比較」 | Draggable | back.out | 點擊加入 | 點擊加入 |

## 8. 動物醫院查詢 Vet Finder

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| V1 | 縣市／行政區下拉，結果列表 stagger 進場 | 選擇 | TransitionGroup | 300ms，stagger 0.05 | 同 | 直接 |
| V2 | 地圖（Leaflet，時間允許）：列表 hover ↔ 地圖標記彈跳同步 | hover／點擊 | Leaflet + CSS | 400ms | 點擊列表 → 地圖飛到該點 | 不飛行，直接定位 |
| V3 | 「打電話前確認」提醒 chip 搖晃一次吸引注意 | 進入頁面 | CSS | 600ms，僅一次 | 同 | 靜態 |
| V4 | 一鍵撥號／導航按鈕 squish | 點擊 | G4 | — | 同 | — |

## 9. Hammy AI

| # | 互動 | 觸發 | 函式庫 | 時間／曲線 | 手機 | 減少動態 |
|---|---|---|---|---|---|---|
| A1 | 聊天面板從 Hammy 頭像「彈出」 | 點擊頭像 | Vue Transition + GSAP | back.out 350ms | 全螢幕底部抽屜 | 淡入 |
| A2 | 打字中：Hammy 啃瓜子動畫（三點） | 等待回應 | CSS | 迴圈 | 同 | 「Hammy 正在想…」文字 |
| A3 | 建議問題 chip（快速提問） | 點擊 | G4 | — | 橫向捲動 | — |
| A4 | 健康相關回答：Hammy 切換為「認真模式」表情，不做俏皮動作 | 偵測健康類別 | CSS | — | 同 | — |

---

## 10. 驗收方式

1. Chrome DevTools Performance：首頁捲動錄製無長任務 > 50ms 由動畫造成。
2. Lighthouse（行動）：Performance ≥ 85、Accessibility ≥ 95（目標）。
3. 系統開啟「減少動態」後逐頁檢查：無位移動畫、無視差、無粒子。
4. 關閉「Hammy 角色動畫」後：角色不再移動，AI 入口仍可用。
5. 實機測試：iPhone Safari、Android Chrome 各一台；平板一台。
