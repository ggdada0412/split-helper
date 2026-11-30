# 揪團分帳小幫手

## 專題基本資訊

| 項目 | 內容 |
| --- | --- |
| 專題題目 | 揪團分帳小幫手 |
| 組別 | 第 ＿＿ 組 |
| 組長姓名 | （請填寫） |
| 組員姓名 | （請填寫）、（請填寫）、（請填寫） |
| 線上展示 | <https://ggdada0412.github.io/split-helper/> |
| 原始碼 | <https://github.com/ggdada0412/split-helper> |
| 相關文件 | [作業 3：需求分析與使用案例](./hw3.md)、[作業 4：UML 類別圖、循序圖與活動圖](./hw4.md) |

---

純前端的分帳網頁，使用 React + Vite + Tailwind CSS v4 + Lucide Icons，資料存在瀏覽器 LocalStorage（key：`split-helper:v1`）。

https://ggdada0412.github.io/split-helper/

## 開始使用

```bash
npm install
npm run dev      # 開發模式
npm run build    # 產生 dist/ 靜態檔
```

推送到 `main` 分支後，`.github/workflows/deploy.yml` 會自動建置並部署到 GitHub Pages。

## 功能

- **活動與成員**：點擊標題即可編輯；新增/移除成員，自動分配顏色標籤。移除已參與消費的成員時會跳出確認，並刪除他付款的消費、將他從其他消費的分攤中移除。
- **消費紀錄**：新增、編輯、刪除。付款人單選、分攤成員以頭像膠囊按鈕複選（預設全選，可一鍵全選/取消），即時顯示每人分攤金額。
- **自動結算**：顯示每人墊付、應付、淨餘額（應收翠綠、應付珊瑚紅），並產生最少轉帳次數的還款清單。
- **一鍵複製**：將總花費、消費紀錄與還款清單整理成純文字，方便貼到 LINE 群組。

## 計算說明

- 金額一律以「分」為整數計算，避免浮點誤差。無法整除時，多出的 1 分依成員順序分配，保證分攤總和等於原金額。
- **最小轉帳次數**：若 n 位有餘額的成員可拆成 k 個「餘額總和為 0」的子群組，最少轉帳數為 n − k。非零餘額人數 ≤ 16 時以位元 DP 求出最佳解，再於群組內貪婪配對；超過則退回貪婪法（每次讓欠最多者還給應收最多者）。

## 專案結構

```
.
├── .github/workflows/deploy.yml   # GitHub Pages 自動部署
├── README.md                      # 作業 1、2：專題資訊、分工、甘特圖、PERT/CPM
├── hw3.md                         # 作業 3：需求與使用案例
├── hw4.md                         # 作業 4：類別圖、循序圖、活動圖
└── src/
    ├── App.jsx                  # 狀態管理與版面（桌機雙欄 / 手機單欄）
    ├── components/
    │   ├── ActivityHeader.jsx   # 可編輯的活動標題
    │   ├── MembersCard.jsx      # 成員管理
    │   ├── ExpenseForm.jsx      # 新增 / 編輯消費
    │   ├── ExpenseList.jsx      # 消費紀錄列表
    │   ├── SummaryStats.jsx     # 總花費、筆數、人均
    │   ├── BalanceCard.jsx      # 個人收支
    │   ├── SettlementCard.jsx   # 還款清單與複製按鈕
    │   └── ui.jsx               # Card、Avatar、EmptyState、ConfirmDialog
    ├── hooks/useLocalStorage.js
    └── utils/
        ├── settle.js            # 收支計算與最小轉帳演算法
        ├── money.js             # 金額格式化與平分
        ├── summaryText.js       # 複製用純文字
        ├── clipboard.js
        └── colors.js            # 成員顏色
```

---

## 組員任務分配表

角色欄的「組長、組員 A、B、C」請替換成實際姓名。任務代號對應下方甘特圖與 PERT/CPM 網路圖。

| 成員 | 角色 | 主要職責 | 負責任務 |
| --- | --- | --- | --- |
| 組長（請填寫） | 專案經理、系統分析 | 時程控管、需求訪談、規格與 UML 文件、整合與部署 | A、B、C、G、I、K |
| 組員 A（請填寫） | 前端與 UI/UX 設計 | Bento Grid 版面、RWD、頭像膠囊按鈕、空狀態提示 | D、F |
| 組員 B（請填寫） | 核心邏輯開發 | `money.js` 整數分計算、`settle.js` 最小轉帳演算法、LocalStorage 儲存 | E、G |
| 組員 C（請填寫） | 測試與文件 | 演算法隨機測試、跨裝置測試、使用說明與期末簡報 | H、J |

| 代號 | 任務 | 工期 | 前置任務 | 負責人 |
| --- | --- | --- | --- | --- |
| A | 需求訪談與題目確認 | 7 天 | — | 組長 |
| B | 需求分析與規格撰寫（作業 3） | 14 天 | A | 組長、全員 |
| C | 系統設計與 UML（作業 4） | 14 天 | B | 組長、組員 B |
| D | UI/UX 視覺與互動設計 | 10 天 | B | 組員 A |
| E | 結算演算法與金額模組開發 | 14 天 | C | 組員 B |
| F | 前端元件開發 | 21 天 | C、D | 組員 A |
| G | 系統整合（LocalStorage、一鍵複製） | 7 天 | E、F | 組員 B、組長 |
| H | 功能與相容性測試 | 7 天 | G | 組員 C |
| I | GitHub Pages 部署 | 3 天 | H | 組長 |
| J | 使用說明與期末簡報製作 | 6 天 | I | 組員 C |
| K | 期末成果發表 | 3 天 | J | 全員 |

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
    classDef normal fill:#eef2ff,stroke:#6366f1,stroke-width:1px,color:#312e81
    classDef terminal fill:#4f46e5,stroke:#312e81,color:#ffffff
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
