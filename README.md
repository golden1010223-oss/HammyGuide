# HammyGuide ｜倉鼠照護與互動學習

[開啟正式網站](https://hammyguide-gggg-726a.vercel.app/) · [3D 動作與月齡](https://hammyguide-gggg-726a.vercel.app/actions.html#growth) · [用品圖鑑](https://hammyguide-gggg-726a.vercel.app/actions.html#library) · [驗收紀錄](docs/ACCEPTANCE.md) · [AI 開發紀錄](AI_LOG.md)

在鼠窩領養一隻倉鼠，取名後可布置空間、觀察動作和練習每天的照護。訪客進度只留在目前瀏覽器，帳號可同步到 MongoDB。遊戲時間、情緒和室溫是模擬值。健康檢查只能協助整理觀察，實際病況請洽獸醫。

## 展示路線

1. 在首頁取名、選品種與毛色，再選籠子。用「佈置 → 換籠子」試試 200 × 80 × 60 cm 和兩層墊料。手機或平板可轉橫，也可點「繼續直向操作」。
2. 按「任務 → 補充主食」。沒有食盆時先選一個，再確認含顆粒飼料，按「放入食盆」。可加入配菜。換水、清理浴砂和觀察事件分別記錄，每項完成後保留 24 小時。
3. 到 [關於](https://hammyguide-gggg-726a.vercel.app/about) 的相簿上下捲動，照片在裁切框內以不同速度和方向位移。系統減少動態時可在設定暫選「完整」。
4. 在 [飲食百科](https://hammyguide-gggg-726a.vercel.app/foods) 搜尋食物，或到 [新手指南](https://hammyguide-gggg-726a.vercel.app/care) 閱讀照護重點。

## 本機執行

本次使用 Node.js 24 與 npm workspaces。在專案根目錄操作，建議使用 Node.js 24。

```sh
git clone https://github.com/golden1010223-oss/HammyGuide.git
cd HammyGuide
npm ci
npm run dev
```

瀏覽 http://localhost:5173 ，Vite 把 /api 轉送至 http://127.0.0.1:3000 。未提供 MONGODB_URI 的開發環境會啟動臨時 MongoDB，首次需連網下載執行檔，關閉後資料會消失。要持久保存請複製 [.env.example](.env.example) 為根目錄 .env，填入自己開發資料庫的連線字串。伺服器會為空資料庫建立初始內容。請勿將機密放進 VITE_ 變數、Git 或前端。

```sh
npm test
npm run build
npm start
```

先停止開發服務，再使用上面的指令。建置會產生 client/dist 與獨立入口 actions.html。用 http://localhost:3000/actions.html#library 測試圖鑑。伺服器測試使用隔離的臨時資料庫。

## Vercel 部署

- 匯入此儲存庫，根目錄維持專案根層。使用 [vercel.json](vercel.json) 的安裝命令、npm run build 及 client/dist 輸出設定。API 入口為 [api/index.js](api/index.js)，其他前端路由會落到 index.html。
- 在 MongoDB Atlas 建立資料庫及限制到該庫的帳號，設定允許的連線來源。在 Vercel 對應環境設定 MONGODB_URI，CLIENT_ORIGIN 設成自己的正式網址。正式環境缺少資料庫連線會報錯。重新部署後檢查 /api/v1/health 和 /api/v1/stats。
- 可選的問答服務、管理員初始化與其他變數見 .env.example。只在伺服器設定。AI 服務未連線時可用站內規則。網站不需要下載額外語言模型即可啟動。
- 指令列部署可在登入 Vercel 後執行 `npx vercel link`，確認選中自己的專案，再執行 `npx vercel --prod`。

## 程式與素材

| 功能 | 入口 |
| --- | --- |
| Vue、Pinia、API | [前端](client/src)、[帳號](client/src/stores/account.js)、[請求](client/src/api/http.js) |
| Node.js、Express、MongoDB | [路由](server/src/app.js)、[資料庫](server/src/db.js)、[資料表](server/src/models.js)、[初始資料](server/seed) |
| Three.js 與規則 | [鼠窩](client/src/views/HabitatView.vue)、[模型與動作](client/src/features/habitat)、[共用邏輯](shared/habitat)、[Rust 原始碼](rust/habitat.rs) |
| 建置圖鑑 | [模板](scripts/preview.html)、[互動](scripts/preview.js)、[建置](scripts/build-preview.mjs) |
| GSAP | [註冊](client/src/main.js)、[相簿視差](client/src/views/AboutView.vue) |

用品圖鑑跟網站一起建置、一起部署，不用另裝。48 件用品含 23 件 [GLB](client/public/models/v3/props)，其餘由程式建立：[木製用品](client/src/features/habitat/birch.js) 與 [新增用品](client/src/features/habitat/crafts.js)。圖鑑預覽頁集中嵌入素材，首頁不用先下載這一整頁。遊戲用品與百科中的用品類別是兩份不同用途的資料。就醫頁的靜態名單也與資料庫診所筆數分開。

素材與引用見 [SOURCES.md](SOURCES.md)。舊版企劃、設計與 AI 紀錄保留開發脈絡，部分設計參考圖片未收錄。現行功能以程式與本次驗收為準。公開檢視不代表所有照片和模型都授權再散布。
