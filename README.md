# 揪團分帳小幫手

純前端的分帳網頁，使用 React + Vite + Tailwind CSS v4 + Lucide Icons，資料存在瀏覽器 LocalStorage（key：`split-helper:v1`）。

https://ggdada0412.github.io/split-helper/

## 開始使用

```bash
npm install
npm run dev      # 開發模式
npm run build    # 產生 dist/ 靜態檔
```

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
src/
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
