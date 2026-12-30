# HammyGuide 期末驗收

2026-12-30（台灣時間） · [正式網站](https://hammyguide-gggg-726a.vercel.app/) · [原始碼](https://github.com/golden1010223-oss/HammyGuide) · [用品圖鑑](https://hammyguide-gggg-726a.vercel.app/actions.html#library) · [模型與月齡](https://hammyguide-gggg-726a.vercel.app/actions.html#growth)

本次在原專案修正並部署。操作紀錄涵蓋修訂過程與上線後複測，最終資源與資料庫檢查使用入口 index-B2bB5pjT.js。數據為單次實測，不代表所有裝置和網路。

## 課程要求與證據

| 項目 | 檔案 | 實際結果與範圍 |
| --- | --- | --- |
| 1. RWD | [直橫切換](../client/src/components/layout/TurnDevice.vue)、[尺寸與操作面板](../client/src/styles/diary.css)、[場景介面](../client/src/styles/malt.css) | 五種瀏覽器視窗操作抽測，見下表。未用實體裝置做觸控、鍵盤、瀏覽器相容性全測。 |
| 2. Node、Express、MongoDB | [啟動](../server/src/server.js)、[DB](../server/src/db.js)、[模型](../server/src/models.js)、[路由](../server/src/app.js)、[函式入口](../api/index.js) | API 健康檢查讀取 Mongoose 連線狀態。正式站讀到食物 49、指南 10、品種 4、用品類別 9。統計中的已核對來源 12，來源端點含 14 筆。診所資料庫為 0，就醫頁使用獨立靜態名單。 |
| 3. Vue 串接和存檔 | [HTTP](../client/src/api/http.js)、[Pinia](../client/src/stores/account.js)、[正式站驗收程式](../scripts/acceptance.mjs) | 實際使用前端帳號模組對正式 API 註冊、寫入、登出、清空測試暫存、重新登入、修改、讀回。最後清除該測試帳號。此流程在 Node 執行，未逐欄操作登入畫面。 |
| 4. GSAP ScrollTrigger | [註冊](../client/src/main.js)、[關於相簿](../client/src/views/AboutView.vue) | 完整動態模式下捲動實測。從 103.64 到 391.82 px，三張相片 yPercent 從 −2.2439、−1.1219、+1.6829 變成 +1.6904、+0.8452、−1.2678。scrub 連動照片在框內的相對位移。減少動態時依設定停用。 |
| 5. Three.js | [場景](../client/src/features/habitat/HabitatStudio.vue)、[倉鼠](../client/src/features/habitat/malt.js)、[動作](../client/src/features/habitat/movement.js)、[用品](../shared/habitat/supplies.js) | 正式站可操作 3D 鼠窩、選籠、放用品及配餐。動作預覽切換一個月老公公鼠與吃瓜子，圖鑑 36/36 張圖片完成。未逐幀檢查所有組合。 |
| 6. 正式站 | [驗收腳本](../scripts/acceptance.mjs)、[路由](../client/src/router/index.js) | 12 個前端路徑與 1 個預覽入口、9 個讀取 API、68 個資源檔檢查。單次時間如下。未做高併發或整頁 LCP 測量。 |
| 7. GitHub | [README](../README.md)、[環境變數](../.env.example)、[忽略規則](../.gitignore) | 公開頁未登入 HTTP 200，從遠端乾淨複製後執行 npm ci 及 npm run build。統一換行格式後重新下載，329 個建置檔逐位元組相符，75 項測試再次通過。提交前比對本機敏感值、常見金鑰型態和檔名。未提交 .env.local、.vercel、密碼或 API 金鑰。 |
| 8. AI 協作 | [開發紀錄](../AI_LOG.md) | 依原始對話整理 Prompt、Problem、Solving，保留舊版歷程。未測外部生成模型可用性。 |
| 9. 重新部署 | [Vercel 設定](../vercel.json) | Vercel production 已更新。首次比對時舊入口尚未切換，待兩個正式網域都顯示新版入口後重新執行，確認檔案內容與當次本機建置一致。 |

## 介面抽測

內建 Chromium 瀏覽器設定以下視窗，縮放取整可能相差 1 CSS px。受測操作未見整頁水平溢出。橫向工具列、清單等元件本身可以捲動。

| 設定尺寸 | 實際操作 |
| --- | --- |
| 桌機 1440 × 900 | 開啟 3D 鼠窩、任務和缺食盆引導，測試相簿視差。 |
| 平板 768 × 1024 | 選「繼續直向操作」，收起籠子面板，完成儲存。 |
| 平板 1024 × 768 | 重新載入任務、放陶瓷水碗和轉角沙浴盆、換水、逐塊清砂。 |
| 手機 390 × 844 | 空白名稱無法繼續。曾誤觸底部指南，修正後「栗子」能進入 2/2。按鈕底約 740 px，導覽頂約 769 px。搜尋蘋果、新手清單 0→1→0、臺中市篩選 12 間、用品頁開圖鑑。 |
| 手機 844 × 390 | 從食盆確認配餐、選籠、調整分層、完成觀察。一次水碗點擊超過測試時限。最終版重測，能在「佈置」選取陶瓷小水碗，進入高度與角度編輯並收到本機儲存提示。 |

瀏覽器另走訪新手指南、健康檢查、來源、問湯圓及登入入口。這些頁面只核對入口或內容顯示，未跑完所有分支、外部連結或管理員操作。

## 每日任務與儲存

- [操作](../client/src/views/HabitatView.vue)、[日常狀態](../client/src/features/habitat/daily.js)、[完成判定](../shared/habitat/routine.js)、[測試](../shared/habitat/routine.test.js)。依每項最後完成時間計算 24 小時，非午夜統一重置。新事件或新髒砂可再處理，不撤銷當日進度。24 小時邊界透過模擬時間驗證。
- 在測試訪客鼠窩依序放入主食 1/4、回應觀察事件 2/4、換水 3/4、清砂 4/4。曾在最後一次點擊後立即重載退回 3/4。修正後相同操作保留 4/4 與完成時間。主食判準為放入含顆粒飼料的餐點，配菜不單獨計入。高架食盆可存放，不代表倉鼠會攀上平台。
- 正式站測試帳號重登後取回「芝麻」、寬 80 cm、木屑 14 cm 與紙棉 16 cm、主食時間和離地 2 cm 的食盆。再次寫入「米糕」與照護點數 49，再以 GET 讀回相符。雲端寫入需網路，未測網路中斷時跨裝置復原。
- [墊料](../shared/habitat/substrate.js)、[邊界](../shared/habitat/bounds.js)、[模型](../client/src/features/habitat/models.js)。可分別輸入長寬高和兩層墊料，保留舊尺寸，新增 200 × 80 × 60 cm，移除鐵籠選項。遊戲的範例尺寸和溫度屬於模擬設定。

## 正式站下載樣本

以 Node fetch 從同一環境逐檔讀取到完整回應，含網路往返。以下為最後一輪，沒有排除首次等待。檔案大小為解碼後的位元組。

| 項目 | 結果 |
| --- | --- |
| 首頁、其他 11 條 SPA 路徑 | 首頁 HTML 525 ms，其餘 27–485 ms。檢查相同的 JS 入口。 |
| 動作及圖鑑頁 | 4,049,256 bytes，439 ms。縮圖仍需逐一繪製，下載時間不含生成縮圖。 |
| 主要 JS 及 CSS | 581,997 bytes、267 ms 與 141,408 bytes、264 ms。建置仍有大檔提示。 |
| API | health 首次 5,004 ms，stats 698 ms、species 470 ms、foods 661 ms、articles 455 ms、checklist 452 ms、products 460 ms、sources 450 ms、health-rules 451 ms。首次請求等待較長。 |
| 資源 | 25 個 JS/CSS、4 個場景 GLB、23 個用品 GLB、3 個倉鼠 GLB、8 張輕量貼圖與 5 個音檔逐位元組相符。GLB 另檢查檔頭。 |

## 重跑

在根目錄執行 `npm ci`、`npm test`、`npm run build`。本次 37 項模型與動作、29 項共用邏輯、9 項隔離資料庫 API 測試均通過。先確定線上與本機為相同版本，再執行 `node scripts/acceptance.mjs`。可透過 CHECK_ORIGIN 指向自己的網站。只有在有權測試的站點才加上 `--write-test`，會註冊一個隨機帳號並在測試結束時嘗試刪除該帳號。
