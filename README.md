# 揪團分帳小幫手
## 專題基本資訊
| 項目 | 內容 |
| --- | --- |
| 專題題目 | 揪團分帳小幫手 |
| 組別 | 第 3 組 |
| 組長姓名 | 黃威哲 |
| 組員姓名 | 蕭惟中、余明諺、蔡其諺 |
| 線上展示 | <https://ggdada0412.github.io/split-helper/> |
| 原始碼 | <https://github.com/ggdada0412/split-helper> |
| 相關文件 | [作業 3：需求分析與使用案例](./hw3.md)、[作業 4：UML 類別圖、循序圖與活動圖](./hw4.md) |
---
純前端的分帳網頁，使用 React 19 + Vite 6 + Tailwind CSS v4 + Lucide Icons，沒有後端與帳號，資料存在瀏覽器 LocalStorage（key：`split-helper:v2`）。

**資料版本與安全**
- **v1 不覆蓋**：舊版資料（key：`split-helper:v1`）會原樣保留作為備援。啟動時若沒有 v2 但有 v1，由純函式 `migrateState`（`src/utils/schema.js`）自動轉成 v2，不會修改 v1。
- **損壞防護**：讀取 v2 失敗（JSON 損壞、格式不對、版本過新）時不會白屏。系統會把損壞內容另存為 `split-helper:v2:corrupt-<時間>`，在畫面上方顯示錯誤，並嘗試改用 v1 還原；兩者都不行才使用空白資料。
- **儲存失敗提示**：寫入失敗（空間不足、無痕模式）時顯示警告，建議先匯出 JSON 備份。

## 開始使用
```bash
npm ci           # 依 package-lock.json 安裝相依套件（也可用 npm install）
npm run dev      # 開發模式
npm test         # Vitest 單元測試（5 個測試檔、62 項）
npm run build    # 產生 dist/ 靜態檔
npm run preview  # 在本機預覽 dist/ 的建置結果
```
推送到 `main` 分支後，`.github/workflows/deploy.yml` 會以 Node 22 執行 `npm ci`（依 `package-lock.json` 鎖定版本）與 `npm run build`，再部署到 GitHub Pages。部署流程目前只建置，不執行 `npm test`，測試請在推送前於本機執行。

## 功能
- **活動、成員與別名**：點擊標題即可編輯。新增成員會自動分配顏色標籤，名稱不可空白或重複。CSV 匯入遇到未知名稱時，可對應到既有成員並記住為別名（`aliases`），之後匯入就能自動辨識。
- **安全移除成員**：移除前由 `analyzeMemberRemoval` 分析影響，並在確認視窗列出幾筆付款、幾筆分攤、涉及的總金額與還款筆數。如果他是付款人、有還款紀錄、參與「指定金額」消費，或是某筆消費唯一的分攤者，會先阻擋並說明該怎麼處理，避免整筆帳消失。
- **進階拆帳**：平均分攤、指定金額（即時核對合計是否等於小計）、比例權重（例如 2:1:1，可填小數）。
- **多人共同墊付**：預設單一付款人；可一鍵切換為多人墊付，各自填金額，並即時核對墊付總額是否等於含費折後總額。
- **服務費／稅金與折扣**：`feeRate`（%）與 `discount`（元）依各人的基礎比例等比例攤提，最終加總一定等於含費折後總額。
- **尾差規則**：右上角可切換 `first`（名單靠前者）、`payer`（主要墊付人吸收）、`largest`（分攤金額最大者吸收）。
- **算式依據卡**：消費紀錄可展開，顯示總額、付款人、計算公式、費率與折扣、每人比例與分攤、尾差歸屬，以及建立與更新時間，讓團員自行核對。
- **兩段式還款確認與撤銷**：在轉帳建議上按「標記已轉帳」（待確認），收款人按「確認收到」後才會從淨額扣除；任何一筆都可撤銷（已確認者會再次詢問）。
- **即時重算的結算報表**：每次開啟都依最新資料重算，顯示重算時間、每人明細、最少轉帳建議（註明精確 DP 或貪婪近似）、還款紀錄與消費明細。報表可匯出 CSV（`結算結果_YYYYMMDD_HHMM.csv`，開頭帶 UTF-8 BOM，Excel 不亂碼）或列印／存成 PDF；轉帳建議區可一鍵複製 LINE 對帳文字（含服務費／折扣、拆帳模式、還款進度與尾差規則）。
- **CSV 帳單匯入**：選擇或拖曳 `.csv`，可下載範例；自動辨識欄位並可手動調整對應；先以 UTF-8 解碼，失敗時退回 Big5（Excel 繁中版常見）。有問題的列不會中斷整批，而是存入 `pendingIssues`。
- **非阻塞的待確認橫幅**：淺黃色提醒橫幅提供「現在處理」與「以後再說」（暫時收合）。處理時可修正、忽略或復原；未知成員可新增或對應到既有成員。
- **JSON 備份與還原**：匯出含版本與匯出時間的完整備份；還原前先驗證格式並跳出覆蓋確認，覆蓋前會把目前資料另存到 `split-helper:pre-restore`。
- **視覺與模式**：湖水青（teal）SaaS 圓角卡片風，淺薄荷綠為選中標籤，刪除類操作用淡粉紅外框。可切換日間／夜間模式，並提供開發者模式（顯示整數分、未四捨五入的比例、尾差調整量、演算法與被略過的項目）。桌機為兩欄、右欄固定在視窗上方，手機為單欄。

## 計算說明
- 金額一律以「分」為整數計算（`toCents`），避免浮點誤差。對外資料（`amount`、`payers[].amount`、`discount`、`repayments[].amount`）的單位是「元」。
- **含費折後總額**：`總額 = 小計 + round(小計 × feeRate ÷ 100) − discount`，必須大於 0。服務費率限制在 0 到 100%，單筆小計上限為 $10,000,000。
- **分攤**：依基礎比例（平均＝每人 1 份、權重＝權重 × 100 取整、指定金額＝各人金額）把總額無條件捨去後分給每個人，剩下的「分」依 `remainderRule` 處理。三種規則下各人加總都等於總額：
  - `first`：名單靠前的人各多 1 分（與舊版 v1 的平分規則相同）。
  - `payer`：由主要墊付人（墊付金額最大者）一人吸收；他若沒參與分攤，退回 `first`。
  - `largest`：由捨去後分攤金額最大者一人吸收，同額取名單靠前者。
- **付款人**：`payers` 的墊付金額合計必須等於含費折後總額，否則該筆不會被計入。
- **個人帳務**：`computeBalances(members, expenses, repayments, { remainderRule })` 回傳 `{ balances, skippedExpenses, warnings, totalCents, splits }`。`net = 墊付 − 應分攤 + 已付出的已確認還款 − 已收到的已確認還款`，總和恆為 0；只有 `status === 'confirmed'` 的還款會計入。資料不完整的消費不會被靜默略過，會列在 `skippedExpenses` 並附上原因（畫面上標示「未計入結算」），異常的還款則產生 `warnings`。
- **最小轉帳次數**：`planTransfers` 回傳 `{ transfers, method, participants }`。若 n 位有餘額的成員可拆成 k 個「餘額總和為 0」的子群組，最少轉帳數為 n − k。非零餘額人數 n ≤ 16 時（`method: 'exact'`）以位元 DP 求出最佳解，再於群組內貪婪配對；超過 16 人（`'greedy'`）退回貪婪近似，不保證筆數最少；沒有人需要轉帳時為 `'none'`。
## 專案結構
```
.
├── .github/workflows/deploy.yml   # GitHub Pages 自動部署（npm ci → npm run build）
├── .gitignore
├── README.md                      # 作業 1、2：專題資訊、v2 技術現況、甘特圖、PERT/CPM
├── hw3.md                         # 作業 3：需求分析（FR/NFR）與使用案例
├── hw4.md                         # 作業 4：UML 類別圖、循序圖、活動圖與畫面參考
├── images/                        # 文件用 SVG 圖（供 README、hw3.md、hw4.md 嵌入）
│   ├── usecase.svg                #   使用案例圖
│   ├── erd.svg                    #   概念 ERD
│   ├── s1_main.svg                #   主畫面線框圖
│   ├── s2_expense_explain.svg     #   進階消費表單與算式依據卡
│   ├── s3_report.svg              #   結算報表彈窗
│   ├── s4_import.svg              #   匯入與備份彈窗
│   ├── s5_pending.svg             #   待確認橫幅與處理彈窗
│   ├── r1_report_print.svg        #   A4 列印／PDF 版面
│   └── r2_csv.svg                 #   匯出 CSV 欄位結構
├── index.html                     # 入口，含防止夜間模式閃爍的小腳本
├── package.json
├── package-lock.json              # 鎖定版本，CI 以 npm ci 安裝
├── vite.config.js
├── public/favicon.svg
└── src/
    ├── main.jsx
    ├── index.css                  # Tailwind、@custom-variant dark、@media print
    ├── App.jsx                    # 狀態管理與版面（桌機雙欄 / 手機單欄）
    ├── components/
    │   ├── ActivityHeader.jsx     # 可編輯的活動標題與右上角操作列
    │   ├── MembersCard.jsx        # 成員管理與安全移除流程
    │   ├── ExpenseForm.jsx        # 新增 / 編輯消費（拆帳分頁、多人墊付、驗證）
    │   ├── ExpenseList.jsx        # 消費紀錄列表，可展開算式依據卡
    │   ├── ExplainCard.jsx        # 算式依據卡
    │   ├── SummaryStats.jsx       # 總花費、筆數、人均
    │   ├── BalanceCard.jsx        # 個人帳務
    │   ├── SettlementCard.jsx     # 轉帳建議、還款紀錄、複製與報表入口
    │   ├── ReportModal.jsx        # 結算報表（即時重算、CSV、列印）
    │   ├── ImportModal.jsx        # CSV 匯入、JSON 備份與還原
    │   ├── PendingBanner.jsx      # 淺黃色待確認橫幅
    │   ├── PendingIssuesModal.jsx # 待確認事項處理（修正、忽略、復原）
    │   ├── ui.jsx                 # Card、Avatar、EmptyState、Badge、ConfirmDialog、Modal
    │   └── styles.js              # 共用的 Tailwind class（主色、薄荷綠、淡粉紅）
    ├── hooks/useLocalStorage.js   # 讀寫、v1 遷移與損壞防護（readPersisted）
    └── utils/
        ├── schema.js              # v2 結構、migrateState、parseBackup、removeMemberFromState
        ├── money.js               # 整數分運算、拆帳引擎、explainExpenseSplit
        ├── settle.js              # computeBalances、planTransfers、analyzeMemberRemoval
        ├── export.js              # buildReportData、buildCsv、JSON 備份與下載
        ├── importCsv.js           # CSV 解碼、解析、欄位對應與逐列檢查
        ├── summaryText.js         # LINE 對帳文字
        ├── format.js              # 日期時間格式
        ├── id.js                  # uid()
        ├── clipboard.js
        ├── colors.js              # 成員顏色
        └── __tests__/             # Vitest 單元測試（money、schema、settle、importCsv、export）
```
## 系統架構圖預覽
詳細的需求與使用案例見 [作業 3](./hw3.md)，類別圖、循序圖、活動圖與畫面參考見 [作業 4](./hw4.md)。

**使用案例圖**（[hw3.md](./hw3.md)）

![使用案例圖](images/usecase.svg)

**概念 ERD**（[hw4.md](./hw4.md)）

![概念 ERD](images/erd.svg)

**主畫面線框圖**（[hw4.md](./hw4.md)）

![主畫面線框圖](images/s1_main.svg)

---


## 專題甘特圖

時程為 2026/10/01 至 2026/12/21，共 82 天。紅色為關鍵路徑上的任務。

```mermaid
gantt
    title 揪團分帳小幫手 專題時程 2026/10/01 至 12/21
    dateFormat YYYY-MM-DD
    axisFormat %m/%d
    todayMarker off

    section 規劃
    A 需求訪談與題目確認        :crit, a, 2026-10-01, 7d
    B 需求分析與規格撰寫        :crit, b, after a, 14d

    section 設計
    C 系統設計與 UML            :crit, c, after b, 14d
    D UI/UX 視覺與互動設計      :d, after b, 10d

    section 開發
    E 結算演算法與金額模組      :e, after c, 14d
    F 前端元件開發              :crit, f, after c d, 21d
    G 系統整合                  :crit, g, after e f, 7d

    section 測試與部署
    H 功能與相容性測試          :crit, h, after g, 7d
    I GitHub Pages 部署         :crit, i, after h, 3d

    section 結案
    J 使用說明與期末簡報        :crit, j, after i, 6d
    K 期末成果發表              :crit, k, after j, 3d
    期末發表日                  :milestone, m1, 2026-12-21, 0d
```

| 任務 | 開始 | 結束 |
| --- | --- | --- |
| A | 10/01 | 10/07 |
| B | 10/08 | 10/21 |
| C | 10/22 | 11/04 |
| D | 10/22 | 10/31 |
| E | 11/05 | 11/18 |
| F | 11/05 | 11/25 |
| G | 11/26 | 12/02 |
| H | 12/03 | 12/09 |
| I | 12/10 | 12/12 |
| J | 12/13 | 12/18 |
| K | 12/19 | 12/21 |

## PERT/CPM 網路圖

每個節點標示任務工期，以及最早開始 / 最早完成（ES / EF）與最晚開始 / 最晚完成（LS / LF），單位為「第幾天」（10/01 為第 0 天）。**紅色粗線與紅色節點為關鍵路徑**。

```mermaid
flowchart LR
    S(("開始"))
    A["A 需求訪談<br/>工期 7 天<br/>ES 0 / EF 7<br/>LS 0 / LF 7"]
    B["B 需求分析<br/>工期 14 天<br/>ES 7 / EF 21<br/>LS 7 / LF 21"]
    C["C 系統設計 UML<br/>工期 14 天<br/>ES 21 / EF 35<br/>LS 21 / LF 35"]
    D["D UI/UX 設計<br/>工期 10 天<br/>ES 21 / EF 31<br/>LS 25 / LF 35<br/>寬裕 4 天"]
    E["E 演算法開發<br/>工期 14 天<br/>ES 35 / EF 49<br/>LS 42 / LF 56<br/>寬裕 7 天"]
    F["F 前端元件開發<br/>工期 21 天<br/>ES 35 / EF 56<br/>LS 35 / LF 56"]
    G["G 系統整合<br/>工期 7 天<br/>ES 56 / EF 63<br/>LS 56 / LF 63"]
    H["H 測試<br/>工期 7 天<br/>ES 63 / EF 70<br/>LS 63 / LF 70"]
    I["I 部署<br/>工期 3 天<br/>ES 70 / EF 73<br/>LS 70 / LF 73"]
    J["J 文件與簡報<br/>工期 6 天<br/>ES 73 / EF 79<br/>LS 73 / LF 79"]
    K["K 期末發表<br/>工期 3 天<br/>ES 79 / EF 82<br/>LS 79 / LF 82"]
    Z(("完成<br/>共 82 天"))

    S ==> A
    A ==> B
    B ==> C
    B --> D
    C --> E
    C ==> F
    D --> F
    E --> G
    F ==> G
    G ==> H
    H ==> I
    I ==> J
    J ==> K
    K ==> Z

    classDef critical fill:#ffe4df,stroke:#e0503f,stroke-width:3px,color:#7a1f14
    classDef normal fill:#e6f7f5,stroke:#0d9488,stroke-width:1px,color:#0f766e
    classDef terminal fill:#0f766e,stroke:#0d9488,color:#ffffff
    class A,B,C,F,G,H,I,J,K critical
    class D,E normal
    class S,Z terminal

    linkStyle 0,1,2,5,8,9,10,11,12,13 stroke:#e0503f,stroke-width:4px
    linkStyle 3,4,6,7 stroke:#94a3b8,stroke-width:1.5px,stroke-dasharray:5 5
```

**關鍵路徑**：A → B → C → F → G → H → I → J → K，總工期 7 + 14 + 14 + 21 + 7 + 7 + 3 + 6 + 3 = **82 天**，剛好是 10/01 到 12/21。

| 任務 | 寬裕時間（LS − ES） | 說明 |
| --- | --- | --- |
| D UI/UX 設計 | 4 天 | 最晚可延到 10/26 開始，不影響前端開發 |
| E 演算法開發 | 7 天 | 最晚可延到 11/12 開始，不影響系統整合 |
| 其他任務 | 0 天 | 位於關鍵路徑，任何延誤都會延後期末發表 |
