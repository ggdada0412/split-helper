# 作業 4：UML 類別圖、循序圖與活動圖
專題題目：**揪團分帳小幫手**　｜　[回到 README](./README.md)　｜　[作業 3](./hw3.md)

本專案是 React 函式元件與純函式模組，沒有 JavaScript `class`。以下類別圖把「資料結構」畫成一般類別，把「元件、Hook 與工具模組」以 stereotype（`<<component>>`、`<<hook>>`、`<<module>>`）標示，欄位與函式名稱皆與 `src/` 內的程式碼（資料格式 `split-helper:v2`）一致。使用案例的編號與內容見 [作業 3](./hw3.md)。

## 1. UML 類別圖
```mermaid
classDiagram
    direction LR
    class AppState {
        +number schemaVersion
        +string title
        +Array~Member~ members
        +Settings settings
        +Array~Expense~ expenses
        +Array~Repayment~ repayments
        +Array~PendingIssue~ pendingIssues
    }
    class Settings {
        +string remainderRule
        +string theme
        +boolean devMode
    }
    class Member {
        +string id
        +string name
        +number color
        +Array~string~ aliases
    }
    class Expense {
        +string id
        +string title
        +number amount
        +string splitMode
        +Array~Payer~ payers
        +Array~string~ participantIds
        +Object weights
        +Object exactAmounts
        +number feeRate
        +number discount
        +string note
        +number createdAt
        +number updatedAt
    }
    class Payer {
        +string memberId
        +number amount
    }
    class Repayment {
        +string id
        +string fromId
        +string toId
        +number amount
        +number createdAt
        +string status
        +number confirmedAt
    }
    class PendingIssue {
        +string id
        +string source
        +number row
        +string status
        +number createdAt
        +Array~IssueReason~ reasons
        +IssueDraft draft
        +string resolvedExpenseId
        +number resolvedAt
    }
    class IssueReason {
        +string type
        +string message
        +Array~string~ names
    }
    class IssueDraft {
        +string title
        +number amount
        +string amountRaw
        +number feeRate
        +string note
        +string payerName
        +Array~string~ participantNames
    }
    class ExpenseSplit {
        +boolean ok
        +Array~string~ errors
        +number subtotalCents
        +number feeCents
        +number discountCents
        +number totalCents
        +string mainPayerId
        +Map payerCents
        +Map shares
        +number remainderCents
        +string effectiveRule
    }
    class Balance {
        +Member member
        +number paid
        +number owed
        +number sent
        +number received
        +number rawNet
        +number net
    }
    class Transfer {
        +string from
        +string to
        +number amount
    }
    class TransferPlan {
        +Array~Transfer~ transfers
        +string method
        +number participants
    }
    class Report {
        +string title
        +Date generatedAt
        +string remainderRule
        +Array~Balance~ balances
        +Array skippedExpenses
        +Array warnings
        +number totalCents
        +Array expenseRows
        +TransferPlan plan
        +Object progress
        +Object repayments
    }
    class MemberColor {
        +string key
        +string avatar
        +string soft
    }
    class App {
        <<component>>
        -AppState data
        -string editingId
        -object confirm
        -boolean copied
        -string toast
        -string modal
        -string dismissedSig
        +addMember(name) void
        +removeMember(member) void
        +saveExpense(payload) void
        +startEdit(expense) void
        +deleteExpense(expense) void
        +markTransferred(transfer) void
        +confirmRepayment(id) void
        +undoRepayment(repayment) void
        +importCsv(result) void
        +resolveIssue(id, resolution) void
        +ignoreIssue(id) void
        +restoreIssue(id) void
        +restoreState(state) void
        +updateSettings(patch) void
        +handleCopy() Promise
    }
    class ActivityHeader {
        <<component>>
        -boolean editing
        -string draft
        +save() void
    }
    class MembersCard {
        <<component>>
        -string name
        -string error
        -object removal
        +submit(event) void
        +requestRemove(member) void
    }
    class ExpenseForm {
        <<component>>
        -string title
        -string amount
        -string mode
        -string payerMode
        -string payerId
        -Object payerAmounts
        -Array~string~ participantIds
        -Object weights
        -Object exact
        -string feeRate
        -string discount
        -string note
        -boolean showErrors
        +toggle(id) void
        +toggleAll() void
        +reset() void
        +submit(event) void
    }
    class ExpenseList {
        <<component>>
        -Set openIds
        +toggleOpen(id) void
    }
    class ExplainCard {
        <<component>>
    }
    class SummaryStats {
        <<component>>
    }
    class BalanceCard {
        <<component>>
    }
    class SettlementCard {
        <<component>>
    }
    class ReportModal {
        <<component>>
        -Report report
        +exportCsv() void
    }
    class ImportModal {
        <<component>>
        -string tab
        -object csv
        -object result
        +handleFile(file) Promise
    }
    class PendingBanner {
        <<component>>
    }
    class PendingIssuesModal {
        <<component>>
        -object choices
        +submit() void
    }
    class UiKit {
        <<component>>
        +Card()
        +CardHeader()
        +Avatar()
        +EmptyState()
        +Badge()
        +ConfirmDialog()
        +Modal()
    }
    class useLocalStorage {
        <<hook>>
        +useLocalStorage(key, initialValue, options) Array
        +readPersisted(storage, key, initialValue, options) Object
    }
    class Schema {
        <<module>>
        +createInitialState() AppState
        +migrateState(raw) AppState
        +migrateWithReport(raw) Object
        +parseBackup(text) Object
        +buildBackup(state, now) Object
        +removeMemberFromState(state, memberId) AppState
        +normalizeExpense(e) Expense
    }
    class Money {
        <<module>>
        +toCents(value) number
        +fromCents(cents) number
        +formatMoney(cents, options) string
        +computeTotals(expense) Object
        +computeExpenseSplit(expense, members, rule) ExpenseSplit
        +allocateProportional(total, entries, rule, payerId) Object
        +explainExpenseSplit(expense, members, rule) Object
        +splitAmount(totalCents, participantIds) Map
    }
    class Settle {
        <<module>>
        +computeBalances(members, expenses, repayments, options) Object
        +planTransfers(balances) TransferPlan
        +minimizeTransfers(balances) Array~Transfer~
        +analyzeMemberRemoval(memberId, members, expenses, repayments, rule) Object
        -greedySettle(people) Array~Transfer~
    }
    class Export {
        <<module>>
        +buildReportData(input) Report
        +buildCsv(report) string
        +csvFileName(now) string
        +buildBackupJson(state, now) string
        +downloadTextFile(name, content, mime) void
        +describeMethod(plan) string
    }
    class ImportCsv {
        <<module>>
        +validateCsvFile(file) string
        +decodeCsvBuffer(buffer) Object
        +parseCsv(text) Array
        +detectColumnMapping(headers) Object
        +buildImportPlan(input) Object
        +draftToExpense(draft, choice, options) Object
        +resolveMemberId(name, members) string
        +buildSampleCsv(members) string
    }
    class SummaryText {
        <<module>>
        +buildSummaryText(report) string
    }
    class Format {
        <<module>>
        +formatDateTime(ts) string
        +formatTimestamp(date) string
    }
    class Id {
        <<module>>
        +uid() string
    }
    class Clipboard {
        <<module>>
        +copyText(text) Promise
    }
    class Colors {
        <<module>>
        +Array~MemberColor~ MEMBER_COLORS
        +getColor(index) MemberColor
        +pickColorIndex(members) number
    }
    AppState "1" *-- "0..*" Member : members
    AppState "1" *-- "1" Settings : settings
    AppState "1" *-- "0..*" Expense : expenses
    AppState "1" *-- "0..*" Repayment : repayments
    AppState "1" *-- "0..*" PendingIssue : pendingIssues
    Expense "1" *-- "1..*" Payer : payers
    Expense "0..*" --> "1..*" Member : participantIds
    Payer "0..*" --> "1" Member : memberId
    Repayment "0..*" --> "1" Member : fromId and toId
    PendingIssue "1" *-- "1..*" IssueReason : reasons
    PendingIssue "1" *-- "1" IssueDraft : draft
    PendingIssue "0..1" --> "0..1" Expense : resolvedExpenseId
    Member ..> MemberColor : color index
    Balance "0..*" --> "1" Member : member
    TransferPlan "1" o-- "0..*" Transfer : transfers
    Transfer "0..*" --> "1" Member : from and to
    Report "1" o-- "1" TransferPlan : plan
    Report "1" o-- "0..*" Balance : balances
    App *-- ActivityHeader : renders
    App *-- MembersCard : renders
    App *-- ExpenseForm : renders
    App *-- ExpenseList : renders
    App *-- SummaryStats : renders
    App *-- SettlementCard : renders
    App *-- BalanceCard : renders
    App *-- PendingBanner : renders
    App *-- PendingIssuesModal : renders
    App *-- ReportModal : renders
    App *-- ImportModal : renders
    ExpenseList *-- ExplainCard : expands
    App --> AppState : manages
    App ..> useLocalStorage : persists
    App ..> Schema : migrate and restore
    App ..> Settle : balances and plan
    App ..> Export : report
    App ..> SummaryText : LINE text
    App ..> Clipboard : copy
    App ..> Colors : pick color
    App ..> Id : uid
    MembersCard ..> Settle : analyzeMemberRemoval
    ExpenseForm ..> Money : computeExpenseSplit
    ExpenseList ..> Money : explainExpenseSplit
    ReportModal ..> Export : buildReportData and buildCsv
    ImportModal ..> ImportCsv : parse and plan
    ImportModal ..> Schema : parseBackup
    ImportModal ..> Export : backup and download
    PendingIssuesModal ..> ImportCsv : draftToExpense
    PendingIssuesModal ..> Colors : pickColorIndex
    PendingIssuesModal ..> Id : uid
    useLocalStorage ..> Schema : migrate option
    Settle ..> Money : computeExpenseSplit
    Export ..> Settle : computeBalances and planTransfers
    Export ..> Money : explainExpenseSplit
    Export ..> Schema : buildBackup
    Export ..> Format : timestamps
    SummaryText ..> Money : formatMoney
    SummaryText ..> Format : formatDateTime
    ImportCsv ..> Money : computeTotals
    ImportCsv ..> Id : uid
    Colors --> MemberColor
    MembersCard ..> UiKit
    ReportModal ..> UiKit
    ImportModal ..> UiKit
```
**單位說明**：`Expense.amount` 是**小計**，`Payer.amount`、`Expense.discount` 與 `Repayment.amount` 都以「元」儲存（計算時一律 `toCents`，轉成整數分）。`Expense.feeRate` 是百分比（0 到 100）。含費折後總額 = 小計 + 服務費 − 折扣，`payers` 的金額合計必須等於它。`ExpenseSplit`、`Balance` 與 `Transfer` 的金額欄位（以 `Cents` 結尾，以及 `paid`、`owed`、`sent`、`received`、`rawNet`、`net`、`amount`）都是「分」。`Member.color` 是 `MEMBER_COLORS` 陣列的索引。

**列舉值**：`Settings.remainderRule` 為 `first`、`payer` 或 `largest`；`Settings.theme` 為 `light` 或 `dark`；`Expense.splitMode` 為 `equal`、`exact` 或 `weight`；`Repayment.status` 為 `pending` 或 `confirmed`；`PendingIssue.status` 為 `open`、`ignored` 或 `resolved`，`source` 為 `csv` 或 `check`；`TransferPlan.method` 為 `exact`、`greedy` 或 `none`。`weights` 只在 `weight` 模式存在，`exactAmounts` 只在 `exact` 模式存在。

---
## 2. UC-1 管理活動成員與全域設定
### 2.1 循序圖
```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant MC as MembersCard
    participant App as App
    participant Col as colors.js
    participant Set as settle.js
    participant Dlg as ConfirmDialog
    participant Sch as schema.js
    participant Hook as useLocalStorage
    participant LS as localStorage
    Note over U,LS: 新增成員
    U->>MC: 輸入名稱並按 Enter 或點擊新增
    MC->>MC: trim 後檢查空白與同名
    alt 名稱空白或同名
        MC-->>U: 顯示錯誤提示
    else 驗證通過
        MC->>App: onAdd(name)
        App->>Col: pickColorIndex(members)
        Col-->>App: 最少使用的顏色索引
        App->>Hook: setData 加入新 Member，aliases 為空陣列
        Hook->>LS: setItem(split-helper:v2, JSON)
        App-->>MC: 以新的 members 重新渲染
        MC-->>U: 清空輸入框並顯示新成員膠囊
    end
    Note over U,LS: 移除成員
    U->>MC: 點擊成員膠囊的移除按鈕
    MC->>Set: analyzeMemberRemoval(id, members, expenses, repayments, rule)
    Set-->>MC: 影響筆數與金額、blockers、canRemove
    alt 沒有任何關聯
        MC->>App: onRemove(member)
    else 有 blockers（付款人、還款、指定金額、唯一分攤者）
        MC->>Dlg: 開啟阻擋視窗，只有我知道了
        Dlg-->>U: 列出影響與需要先處理的事項
        opt 點擊相關消費的編輯
            U->>MC: 編輯
            MC->>App: onEditExpense(expense)
        end
    else 可安全移除
        MC->>Dlg: 開啟確認視窗
        Dlg-->>U: 顯示付款、分攤、還款的筆數與金額
        alt 使用者按確認移除
            U->>Dlg: 確認
            MC->>App: onRemove(member)
        else 使用者取消
            U->>Dlg: 取消
            Dlg-->>MC: onCancel，資料不變
        end
    end
    opt 已呼叫 onRemove
        App->>Sch: removeMemberFromState(state, memberId)
        Sch-->>App: 從分攤、權重與還款中移除，消費不刪除
        App->>Hook: setData
        Hook->>LS: setItem(split-helper:v2, JSON)
        App-->>U: Toast 已移除成員
    end
    Note over U,LS: 全域設定
    U->>App: 切換尾差規則、夜間模式或開發者模式
    App->>Hook: setData 更新 settings
    App->>App: classList.toggle(dark)
    Hook->>LS: setItem(split-helper:v2, JSON)
    App-->>U: 以新規則重算並重新渲染
```
### 2.2 活動圖
```mermaid
flowchart TD
    S(("開始")) --> L["readPersisted 讀取 split-helper:v2"]
    L --> Has{"有可用的資料?"}
    Has -->|是| Load["載入標題、成員、消費與設定"]
    Has -->|否| Init["使用預設狀態"]
    Load --> Choose{"使用者選擇操作"}
    Init --> Choose
    Choose -->|編輯標題| T1["點擊標題並輸入"]
    T1 --> T2{"按下 Esc?"}
    T2 -->|是| T3["放棄修改"]
    T2 -->|否| T4{"標題為空白?"}
    T4 -->|是| T5["恢復為「我的揪團活動」"]
    T4 -->|否| T6["儲存新標題"]
    Choose -->|新增成員| M1["輸入名稱並送出"]
    M1 --> M2["去除前後空白"]
    M2 --> M3{"名稱為空白?"}
    M3 -->|是| M4["提示「請輸入成員名稱」"]
    M4 --> M1
    M3 -->|否| M5{"已有同名成員?"}
    M5 -->|是| M6["提示「已經有同名的成員了」"]
    M6 --> M1
    M5 -->|否| M7["產生 ID<br/>分配最少使用的顏色<br/>aliases 設為空陣列"]
    M7 --> M8["加入成員列表"]
    Choose -->|移除成員| R1["點擊成員的移除按鈕"]
    R1 --> R2["analyzeMemberRemoval 分析影響"]
    R2 --> R3{"有任何關聯?"}
    R3 -->|否| R9["直接移除"]
    R3 -->|是| R4{"有 blockers?"}
    R4 -->|是| R5["顯示「暫時無法移除」<br/>列出影響與相關消費<br/>只有「我知道了」"]
    R5 --> Stop(("結束"))
    R4 -->|否| R6["顯示確認視窗<br/>付款、分攤、還款的筆數與金額"]
    R6 --> R7{"使用者確認?"}
    R7 -->|取消| Stop
    R7 -->|確認移除| R8["從分攤、權重與還款移除<br/>消費保留，由其餘成員重新分攤"]
    Choose -->|全域設定| G1["切換尾差規則、夜間模式或開發者模式"]
    G1 --> G2["更新 settings"]
    T5 --> Save["寫入 split-helper:v2"]
    T6 --> Save
    M8 --> Save
    R9 --> Save
    R8 --> Save
    G2 --> Save
    Save --> Re["重新計算帳務與轉帳建議"]
    Re --> Stop
    T3 --> Stop
```
---
## 3. UC-2 新增、編輯與進階拆帳消費
### 3.1 循序圖
```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant List as ExpenseList
    participant Form as ExpenseForm
    participant Money as money.js
    participant App as App
    participant EC as ExplainCard
    participant Hook as useLocalStorage
    participant LS as localStorage
    opt 編輯既有消費
        U->>List: 點擊鉛筆圖示
        List->>App: onEdit(expense)
        App->>App: setEditingId，捲動到表單
        App->>Form: 以新的 key 重新掛載並帶入 editing
        Form-->>U: 載入資料，卡片外框變為湖水青
    end
    U->>Form: 輸入項目名稱與小計
    U->>Form: 選擇拆帳方式、付款人與分攤者
    opt 服務費、折扣、備註或多人墊付
        U->>Form: 展開選填區或改為多人墊付
    end
    loop 每次修改
        Form->>Money: computeTotals(draft)
        Form->>Money: computeExpenseSplit(draft, members, remainderRule)
        Money-->>Form: ok、errors、shares、remainderCents
        Form-->>U: 顯示含費折後總額、每人分攤與差額提示
    end
    U->>Form: 點擊新增消費或儲存變更
    Form->>Form: 合併名稱檢查與 result.errors
    alt 有錯誤
        Form-->>U: 尚無法儲存，請修正：列出原因，阻擋送出
    else 驗證通過
        Form->>App: onSave(payload)
        alt 新增模式
            App->>Hook: setData 加入新 Expense，含 id、createdAt、updatedAt
            App-->>U: Toast 已新增消費
            Form->>Form: reset() 清空欄位
        else 編輯模式
            App->>Hook: setData 更新該筆 Expense 與 updatedAt
            App->>App: setEditingId(null)
            App-->>U: Toast 已更新這筆消費
        end
        Hook->>LS: setItem(split-helper:v2, JSON)
        App->>List: 以新的 expenses 重新渲染
        List-->>U: 顯示最新消費紀錄
    end
    opt 展開算式依據卡
        U->>List: 點擊箭頭按鈕
        List->>Money: explainExpenseSplit(expense, members, remainderRule)
        Money-->>List: 步驟、公式、每人比例、尾差歸屬
        List->>EC: 渲染 ExplainCard
        EC-->>U: 顯示總額、公式、比例、尾差與建立更新時間
    end
    opt 刪除消費
        U->>List: 點擊垃圾桶圖示
        List->>App: onDelete(expense)
        App-->>U: 確認視窗，刪除這筆消費？
        U->>App: 確認
        App->>Hook: setData 移除該筆
        Hook->>LS: setItem(split-helper:v2, JSON)
    end
```
### 3.2 活動圖
```mermaid
flowchart TD
    S(("開始")) --> P{"已有成員?"}
    P -->|否| P1["顯示「請先在上方新增成員」"]
    P1 --> Stop(("結束"))
    P -->|是| Mode{"使用者要做什麼?"}
    Mode -->|新增| N1["表單預設<br/>付款人為第一位成員<br/>分攤成員全選、拆帳方式為平均"]
    Mode -->|編輯| E1["點擊鉛筆圖示<br/>載入資料並捲動到表單"]
    Mode -->|刪除| D1["點擊垃圾桶圖示"]
    Mode -->|查看算式| X1["點擊箭頭展開算式依據卡"]
    X1 --> X2["explainExpenseSplit 產生公式、比例與尾差歸屬"]
    X2 --> Stop
    N1 --> I1["輸入項目名稱與小計"]
    E1 --> I1
    I1 --> I2["選擇拆帳方式：平均、指定金額或比例權重"]
    I2 --> I3{"多人墊付?"}
    I3 -->|否| I4["單選付款人"]
    I3 -->|是| I5["各人填墊付金額"]
    I4 --> I6["切換分攤成員<br/>依模式填權重或指定金額"]
    I5 --> I6
    I6 --> I7["可選填服務費、折扣與備註"]
    I7 --> I8["即時計算含費折後總額與每人分攤"]
    I8 --> I9{"繼續調整?"}
    I9 -->|是| I2
    I9 -->|否| Sub["點擊送出"]
    Sub --> V{"名稱不空白，且小計、折扣、分攤者、<br/>付款人、墊付合計與指定金額都通過?"}
    V -->|否| Err["顯示「尚無法儲存，請修正：」與原因清單"]
    Err --> I1
    V -->|是| V4{"編輯模式?"}
    V4 -->|否| Add["新增消費<br/>顯示「已新增消費」<br/>重置表單"]
    V4 -->|是| Upd["更新消費與 updatedAt<br/>顯示「已更新這筆消費」<br/>結束編輯模式"]
    D1 --> D2{"確認刪除?"}
    D2 -->|否| Stop
    D2 -->|是| D3["刪除該筆消費"]
    Add --> Save["寫入 LocalStorage"]
    Upd --> Save
    D3 --> Save
    Save --> Re["重新計算統計、帳務與轉帳建議"]
    Re --> Stop
```
---
## 4. UC-3 計算最小轉帳結算、還款追蹤與報表匯出
### 4.1 循序圖
```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant App as App
    participant Settle as settle.js
    participant Money as money.js
    participant SC as SettlementCard
    participant BC as BalanceCard
    participant RM as ReportModal
    participant Exp as export.js
    participant Sum as summaryText.js
    participant Clip as clipboard.js
    participant OS as 剪貼簿與檔案系統
    Note over App: members、expenses 或 repayments 變更時由 useMemo 觸發
    App->>Settle: computeBalances(members, expenses, repayments, remainderRule)
    loop 每一筆消費
        Settle->>Money: computeExpenseSplit(expense, members, rule)
        alt 計算成功
            Money-->>Settle: payerCents 與 shares
            Settle->>Settle: 累加 paid 與 owed
        else 資料不完整
            Money-->>Settle: errors
            Settle->>Settle: 放入 skippedExpenses 並附原因
        end
    end
    loop 每一筆已確認的還款
        Settle->>Settle: 付款方 sent 增加，收款方 received 增加
    end
    Settle-->>App: balances、skippedExpenses、warnings、totalCents
    App->>Settle: planTransfers(id 與 net)
    alt 非零人數不超過 16
        Settle->>Settle: 位元 DP 找出最多零和子群組，群組內 greedySettle
        Settle-->>App: method 為 exact
    else 超過 16 人
        Settle->>Settle: 全體 greedySettle
        Settle-->>App: method 為 greedy
    end
    App->>BC: balances
    BC-->>U: 顯示墊付、應分攤、已還款與淨額
    App->>SC: transfers、plan、repayments
    SC-->>U: 顯示轉帳建議與最少筆數
    Note over U,SC: 還款追蹤（兩段式）
    U->>SC: 點擊標記已轉帳
    SC->>App: onMarkTransferred(transfer)
    App->>App: setData 新增 pending 的還款紀錄
    U->>SC: 收款人點擊確認收到
    SC->>App: onConfirmRepayment(id)
    App->>App: setData 改為 confirmed，Toast 已確認收到
    App->>Settle: 重新 computeBalances 與 planTransfers
    Settle-->>App: 更新後的淨額與剩餘轉帳
    opt 撤銷還款
        U->>SC: 點擊撤銷
        SC->>App: onUndoRepayment(repayment)
        alt 狀態為 confirmed
            App-->>U: 確認視窗，撤銷已確認的還款？
            U->>App: 確認
        end
        App->>App: setData 移除該筆還款，Toast 已撤銷
    end
    Note over U,OS: 結算報表
    U->>SC: 點擊結算報表
    SC->>App: onOpenReport()
    App->>RM: 開啟彈窗（掛載時才計算）
    RM->>Exp: buildReportData(title, members, expenses, repayments, settings, now)
    Exp->>Settle: computeBalances 與 planTransfers
    Exp->>Money: explainExpenseSplit（每筆消費）
    Exp-->>RM: report
    RM-->>U: 顯示重算時間、摘要、每人明細、轉帳建議與消費明細
    opt 匯出 CSV
        U->>RM: 點擊匯出 CSV
        RM->>Exp: buildCsv(report)
        Exp-->>RM: 含 BOM 的 CSV 文字
        RM->>Exp: downloadTextFile(csvFileName(), csv, text/csv)
        Exp->>OS: 下載 結算結果_YYYYMMDD_HHMM.csv
    end
    opt 列印或存成 PDF
        U->>RM: 點擊列印／存成 PDF
        RM->>OS: window.print()
        Note over RM,OS: beforeprint 暫時移除 dark，afterprint 還原
    end
    Note over U,OS: 複製 LINE 對帳文字
    U->>SC: 點擊複製對帳文字
    SC->>App: onCopy()
    App->>Exp: buildReportData(...)
    Exp-->>App: report
    App->>Sum: buildSummaryText(report)
    Sum-->>App: 純文字對帳明細
    App->>Clip: copyText(text)
    alt HTTPS 安全環境
        Clip->>OS: navigator.clipboard.writeText(text)
    else 非安全環境
        Clip->>OS: textarea 搭配 execCommand copy
    end
    alt 複製成功
        Clip-->>App: 完成
        App-->>SC: copied 設為 true
        SC-->>U: 按鈕顯示已複製，2 秒後恢復
    else 複製失敗
        Clip-->>App: 拋出錯誤
        App-->>U: Toast 複製失敗，請確認瀏覽器權限
    end
```
### 4.2 活動圖
```mermaid
flowchart TD
    S(("開始")) --> T["成員、消費或還款資料變更"]
    T --> H{"有消費紀錄?"}
    H -->|否| Empty["顯示空狀態引導<br/>停用複製與報表按鈕"]
    Empty --> Stop(("結束"))
    H -->|是| C1["對每筆消費執行 computeExpenseSplit"]
    C1 --> C2{"資料完整?"}
    C2 -->|否| C3["放入 skippedExpenses 並標示「未計入結算」"]
    C2 -->|是| C4["付款人墊付加上各自金額<br/>分攤成員應分攤加上各自分攤額"]
    C3 --> C5["併入已確認（confirmed）的還款<br/>淨額 = 墊付 − 應分攤 + 付出 − 收到"]
    C4 --> C5
    C5 --> Z{"有非零淨額的成員?"}
    Z -->|否| Clear["轉帳建議為空<br/>顯示「大家都已結清！」"]
    Z -->|是| N{"非零人數 n ≤ 16?"}
    N -->|是| DP["位元 DP 找出最多的零和子群組<br/>群組內貪婪配對<br/>method 為 exact"]
    N -->|否| G2["全體貪婪配對<br/>method 為 greedy"]
    DP --> Show["顯示個人帳務與轉帳建議"]
    G2 --> Show
    Clear --> Show
    Show --> Ask{"使用者要做什麼?"}
    Ask -->|標記已轉帳| R1["新增 pending 還款紀錄"]
    R1 --> R2{"收款人確認收到?"}
    R2 -->|是| R3["改為 confirmed，重新計算淨額與建議"]
    R2 -->|撤銷| R4["刪除紀錄<br/>（已確認者先詢問）"]
    R3 --> T
    R4 --> T
    Ask -->|結算報表| P1["開啟時依最新資料重新計算 buildReportData"]
    P1 --> P2{"匯出方式?"}
    P2 -->|CSV| P3["buildCsv 加上 UTF-8 BOM 並下載"]
    P2 -->|列印或 PDF| P4["window.print()<br/>隱藏按鈕與主畫面，暫時取消夜間模式"]
    P3 --> Stop
    P4 --> Stop
    Ask -->|複製對帳文字| B["buildSummaryText 產生純文字"]
    B --> Sec{"HTTPS 安全環境?"}
    Sec -->|是| W1["navigator.clipboard.writeText"]
    Sec -->|否| W2["隱藏 textarea 搭配 execCommand"]
    W1 --> OK{"複製成功?"}
    W2 --> OK
    OK -->|是| Y["按鈕顯示「已複製，可貼到 LINE」2 秒"]
    Y --> Paste["使用者貼到 LINE 群組"]
    Paste --> Stop
    OK -->|否| X["Toast 提示複製失敗"]
    X --> Stop
    Ask -->|結束| Stop
```
---
## 5. UC-4 匯入 CSV 帳單、JSON 備份還原與待確認處理
### 5.1 循序圖
```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant IM as ImportModal
    participant CSV as importCsv.js
    participant App as App
    participant PB as PendingBanner
    participant PM as PendingIssuesModal
    participant Sch as schema.js
    participant Exp as export.js
    participant Hook as useLocalStorage
    participant LS as localStorage
    Note over U,LS: CSV 帳單匯入
    U->>IM: 選擇或拖曳 .csv
    IM->>CSV: validateCsvFile(file)
    alt 副檔名不是 csv、空檔或超過 2 MB
        CSV-->>IM: 錯誤訊息
        IM-->>U: 顯示錯誤
    else 檔案可用
        IM->>CSV: decodeCsvBuffer(buffer)
        CSV-->>IM: 先試 UTF-8，失敗改用 Big5
        IM->>CSV: parseCsv(text)
        IM->>CSV: detectColumnMapping(headers)
        IM->>CSV: buildImportPlan(rows, mapping, members)
        CSV-->>IM: ready、issues、blankCount
        IM-->>U: 欄位對應、前 3 列預覽、可匯入 N 筆與待確認 M 筆
        opt 調整欄位對應
            U->>IM: 重新選擇欄位
            IM->>CSV: buildImportPlan(...)
        end
        U->>IM: 點擊匯入
        IM->>App: onImportCsv(expenses, issues)
        App->>Hook: setData 加入消費與 pendingIssues
        Hook->>LS: setItem(split-helper:v2, JSON)
        App-->>U: Toast 已匯入 N 筆消費，M 筆待確認
        App->>PB: openIssueCount 大於 0，顯示橫幅
    end
    Note over U,LS: 待確認處理（非阻塞）
    opt 以後再說
        U->>PB: 點擊以後再說
        PB->>App: onDismiss()
        App->>App: 記下目前的待處理簽章，暫時收合
    end
    U->>PB: 點擊現在處理
    PB->>App: onOpen()
    App->>PM: 開啟待確認事項彈窗
    PM-->>U: 列出待確認匯入、未計入結算的消費與警告
    U->>PM: 補齊欄位並為未知成員選擇對應方式
    PM->>CSV: draftToExpense(draft, payerId 與 participantIds)
    alt 仍有錯誤或未選擇對應
        CSV-->>PM: errors
        PM-->>U: 顯示原因
    else 通過
        PM->>App: onResolve(id, newMembers, aliasUpdates, expense)
        App->>Hook: setData 加入新成員、別名與消費，事項標為 resolved
        Hook->>LS: setItem(split-helper:v2, JSON)
    end
    alt 忽略此列
        U->>PM: 點擊忽略此列
        PM->>App: onIgnore(id)
        App->>Hook: setData 事項標為 ignored
    else 復原
        U->>PM: 點擊復原
        PM->>App: onRestore(id)
        App->>Hook: setData 重新開啟事項，已處理者一併刪除新增的消費
    end
    Note over U,LS: JSON 備份與還原
    U->>IM: 點擊下載 JSON 備份
    IM->>Exp: buildBackupJson(state, now)
    IM->>Exp: downloadTextFile(backupFileName(), json, application/json)
    U->>IM: 選擇 .json 備份檔
    IM->>Sch: parseBackup(text)
    alt 格式不正確或版本過新
        Sch-->>IM: ok 為 false 與 errors
        IM-->>U: 這不是有效的備份檔
    else 驗證通過
        Sch-->>IM: state、notes、meta
        IM-->>U: 顯示活動、筆數與匯出時間
        U->>IM: 點擊覆蓋目前資料並還原
        IM-->>U: 確認視窗，確定要覆蓋目前資料？
        U->>IM: 覆蓋並還原
        IM->>App: onRestore(state)
        App->>LS: setItem(split-helper:pre-restore, 目前資料)
        App->>Hook: setData(state)
        Hook->>LS: setItem(split-helper:v2, JSON)
        App-->>U: Toast 已從備份還原
    end
```
### 5.2 活動圖
```mermaid
flowchart TD
    S(("開始")) --> O["開啟「匯入／備份」"]
    O --> Tab{"選擇分頁"}
    Tab -->|CSV 帳單匯入| C1["選擇或拖曳 .csv"]
    C1 --> C2{"副檔名、大小與內容通過檢查?"}
    C2 -->|否| C3["顯示錯誤<br/>只支援 .csv、檔案是空的、太大或沒有資料列"]
    C3 --> C1
    C2 -->|是| C4["UTF-8 解碼，失敗改用 Big5"]
    C4 --> C5["parseCsv 與 detectColumnMapping"]
    C5 --> C6{"已指定「金額」欄?"}
    C6 -->|否| C7["提示請指定金額欄"]
    C7 --> C5
    C6 -->|是| C8["buildImportPlan 逐列檢查"]
    C8 --> C9["顯示預覽<br/>可直接匯入 N 筆，待確認 M 筆"]
    C9 --> C10{"使用者按下匯入?"}
    C10 -->|否| Stop(("結束"))
    C10 -->|是| C11["可辨識的列新增為消費<br/>問題列存入 pendingIssues"]
    C11 --> C12{"有待確認事項?"}
    C12 -->|否| Save["寫入 LocalStorage"]
    C12 -->|是| B1["顯示淺黃色待確認橫幅"]
    B1 --> B2{"使用者選擇"}
    B2 -->|以後再說| B3["暫時收合<br/>其他功能不受影響"]
    B3 --> Save
    B2 -->|現在處理| P1["開啟待確認事項彈窗"]
    P1 --> P2{"對每一筆事項"}
    P2 -->|修正| P3["補欄位<br/>未知成員：新增或對應既有成員並記住別名"]
    P3 --> P4{"draftToExpense 通過驗證?"}
    P4 -->|否| P5["顯示原因"]
    P5 --> P3
    P4 -->|是| P6["新增消費，事項標為已處理"]
    P2 -->|忽略此列| P7["事項標為已忽略"]
    P2 -->|復原| P8["重新開啟事項<br/>已處理者一併刪除新增的消費"]
    P6 --> Save
    P7 --> Save
    P8 --> Save
    Tab -->|JSON 備份與還原| J0{"要做什麼?"}
    J0 -->|匯出| J1["buildBackupJson<br/>含 schemaVersion 與 exportedAt"]
    J1 --> J2["下載 分帳備份_YYYYMMDD_HHMM.json"]
    J2 --> Stop
    J0 -->|還原| J3["選擇 .json"]
    J3 --> J4{"parseBackup 驗證通過?"}
    J4 -->|否| J5["顯示「這不是有效的備份檔」"]
    J5 --> J3
    J4 -->|是| J6["顯示活動、筆數與匯出時間"]
    J6 --> J7{"使用者確認覆蓋?"}
    J7 -->|取消| Stop
    J7 -->|確認| J8["把目前資料存到 split-helper:pre-restore"]
    J8 --> J9["以備份取代目前資料"]
    J9 --> Save
    Save --> Re["重新計算帳務與轉帳建議"]
    Re --> Stop
```
---
## 6. 系統資料結構與畫面參考圖
圖檔存放在 [`images/`](./images)，皆為 SVG，可在 GitHub 上直接檢視。畫面線框圖上的紅點編號與圖下方的說明對應。使用案例圖與需求見 [作業 3](./hw3.md)。

### 6.1 概念 ERD
`split-helper:v2` 實際上是單一 JSON；此圖把巢狀資料還原成實體與關聯（藍色為一般實體，青色為組合實體，灰色虛線為預留或衍生）。

![概念 ERD](images/erd.svg)

### 6.2 畫面與報表線框圖
**s1　主畫面**（UC-1、UC-2、UC-3）

![主畫面線框圖](images/s1_main.svg)

**s2　進階消費表單與算式依據卡**（UC-2）

![進階消費表單與算式依據卡](images/s2_expense_explain.svg)

**s3　結算報表**（UC-3）

![結算報表](images/s3_report.svg)

**s4　匯入與備份**（UC-4）

![匯入與備份](images/s4_import.svg)

**s5　待確認橫幅與處理彈窗**（UC-4）

![待確認橫幅與處理彈窗](images/s5_pending.svg)

**r1　列印／PDF 版面**（UC-3）

![列印與 PDF 版面](images/r1_report_print.svg)

**r2　匯出 CSV 欄位結構**（UC-3）

![匯出 CSV 欄位結構](images/r2_csv.svg)

### 6.3 圖表對照表
| 圖檔 | 內容 | 對應使用案例 | 對應程式 |
| --- | --- | --- | --- |
| `images/usecase.svg` | 使用案例圖：UC-1 到 UC-5 與外部參與者 | UC-1～UC-5（見 [作業 3](./hw3.md)） | — |
| `images/erd.svg` | 概念 ERD：實體、欄位與關聯 | UC-5 | `schema.js`、`useLocalStorage.js` |
| `images/s1_main.svg` | 兩欄主畫面：成員、表單、消費紀錄、統計、轉帳建議、個人帳務 | UC-1、UC-2、UC-3 | `App.jsx`、各卡片元件 |
| `images/s2_expense_explain.svg` | 拆帳模式、多人墊付、服務費與折扣、驗證錯誤、算式依據卡與開發者資訊 | UC-2 | `ExpenseForm.jsx`、`ExplainCard.jsx`、`money.js` |
| `images/s3_report.svg` | 結算報表彈窗與匯出按鈕 | UC-3 | `ReportModal.jsx`、`export.js` |
| `images/s4_import.svg` | CSV 匯入（虛線拖曳區、UTF-8／Big5、欄位對應）與 JSON 備份還原 | UC-4 | `ImportModal.jsx`、`importCsv.js`、`schema.js` |
| `images/s5_pending.svg` | 淺黃色待確認橫幅與待確認事項彈窗 | UC-4 | `PendingBanner.jsx`、`PendingIssuesModal.jsx` |
| `images/r1_report_print.svg` | A4 直式列印版面與列印時隱藏的元素 | UC-3 | `index.css` 的 `@media print`、`ReportModal.jsx` |
| `images/r2_csv.svg` | 匯出 CSV 的區塊與欄位 | UC-3 | `export.js` 的 `buildCsv` |
