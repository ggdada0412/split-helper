# 作業 4：UML 類別圖、循序圖與活動圖

專題題目：**揪團分帳小幫手**　｜　[回到 README](./README.md)　｜　[作業 3](./hw3.md)

本專案是 React 函式元件與純函式模組，沒有 JavaScript `class`。以下類別圖把「資料結構」畫成一般類別，把「元件、Hook 與工具模組」以 stereotype（`<<component>>`、`<<hook>>`、`<<module>>`）標示，欄位與函式名稱皆與 `src/` 內的程式碼一致。

## 1. UML 類別圖

```mermaid
classDiagram
    direction LR

    class AppState {
        +string title
        +Array~Member~ members
        +Array~Expense~ expenses
    }

    class Member {
        +string id
        +string name
        +number color
    }

    class Expense {
        +string id
        +string title
        +number amount
        +string payerId
        +Array~string~ participantIds
        +number createdAt
    }

    class MemberColor {
        +string key
        +string avatar
        +string soft
    }

    class Balance {
        +Member member
        +number paid
        +number owed
        +number net
    }

    class Transfer {
        +string from
        +string to
        +number amount
    }

    class App {
        <<component>>
        -AppState data
        -string editingId
        -object confirm
        -boolean copied
        -string toast
        +addMember(name) void
        +removeMember(member) void
        +saveExpense(payload) void
        +startEdit(expense) void
        +deleteExpense(expense) void
        +handleCopy() Promise
    }

    class ExpenseForm {
        <<component>>
        -string title
        -string amount
        -string payerId
        -Array~string~ participantIds
        -boolean customized
        -string error
        +toggle(id) void
        +toggleAll() void
        +reset() void
        +submit(event) void
    }

    class useLocalStorage {
        <<hook>>
        +useLocalStorage(key, initialValue) Array
    }

    class Settle {
        <<module>>
        +computeBalances(members, expenses) Array~Balance~
        +minimizeTransfers(balances) Array~Transfer~
        -greedySettle(people) Array~Transfer~
    }

    class Money {
        <<module>>
        +toCents(value) number
        +fromCents(cents) number
        +formatMoney(cents, options) string
        +splitAmount(totalCents, participantIds) Map
    }

    class SummaryText {
        <<module>>
        +buildSummaryText(state) string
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
    AppState "1" *-- "0..*" Expense : expenses
    Expense "0..*" --> "1" Member : payerId
    Expense "0..*" --> "1..*" Member : participantIds
    Member ..> MemberColor : color index
    Balance "0..*" --> "1" Member : member
    Transfer "0..*" --> "1" Member : from and to

    App --> AppState : manages
    App ..> useLocalStorage : persists
    App *-- ExpenseForm : renders
    ExpenseForm ..> Money : splitAmount
    App ..> Settle : settle
    App ..> SummaryText : export
    App ..> Clipboard : copy
    App ..> Colors : pick color
    Settle ..> Money : uses
    Settle ..> Balance : creates
    Settle ..> Transfer : creates
    SummaryText ..> Money : formatMoney
    Colors --> MemberColor
```

**單位說明**：`Expense.amount` 以「元」儲存（由整數分 `cents / 100` 轉回）；`Balance` 的 `paid`、`owed`、`net` 與 `Transfer.amount` 皆以「分」為單位的整數。`Member.color` 是 `MEMBER_COLORS` 陣列的索引。

---

## 2. UC-1 管理活動成員

### 2.1 循序圖

```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant MC as MembersCard
    participant App as App
    participant Col as colors.js
    participant Dlg as ConfirmDialog
    participant Hook as useLocalStorage
    participant LS as localStorage

    Note over U,LS: 新增成員
    U->>MC: 輸入名稱並按 Enter 或點擊新增
    MC->>MC: trim 後檢查空白與重複
    alt 名稱空白或重複
        MC-->>U: 顯示錯誤提示
    else 驗證通過
        MC->>App: onAdd(name)
        App->>Col: pickColorIndex(members)
        Col-->>App: 最少使用的顏色索引
        App->>Hook: setData 加入新 Member
        Hook->>LS: setItem(key, JSON)
        App-->>MC: 以新的 members 重新渲染
        MC-->>U: 清空輸入框並顯示新成員膠囊
    end

    Note over U,LS: 移除成員
    U->>MC: 點擊成員膠囊的移除按鈕
    MC->>App: onRemove(member)
    App->>App: 計算 paidCount 與 joinedCount
    alt 沒有相關消費
        App->>Hook: setData 移除該成員
        Hook->>LS: setItem(key, JSON)
    else 有相關消費
        App->>Dlg: 開啟確認對話框
        Dlg-->>U: 顯示受影響的消費筆數
        alt 使用者按下移除
            U->>Dlg: 確認
            Dlg->>App: onConfirm()
            App->>Hook: setData 移除成員並清理 expenses
            Hook->>LS: setItem(key, JSON)
        else 使用者取消
            U->>Dlg: 取消
            Dlg->>App: onCancel()
            App->>App: 關閉對話框，資料不變
        end
    end
```

### 2.2 活動圖

```mermaid
flowchart TD
    S(("開始")) --> L["系統讀取 LocalStorage"]
    L --> Has{"有已儲存的資料?"}
    Has -->|是| Load["載入標題、成員與消費"]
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
    M5 -->|是| M6["提示「已經有同名的成員囉」"]
    M6 --> M1
    M5 -->|否| M7["產生 ID<br/>分配最少使用的顏色"]
    M7 --> M8["加入成員列表"]

    Choose -->|移除成員| R1["點擊成員的移除按鈕"]
    R1 --> R2{"有參與或付款的消費?"}
    R2 -->|否| R6["從成員列表移除"]
    R2 -->|是| R3["顯示確認對話框"]
    R3 --> R4{"使用者確認?"}
    R4 -->|取消| Stop(("結束"))
    R4 -->|移除| R5["刪除由他付款的消費<br/>從分攤名單移除他<br/>刪除沒有分攤者的消費"]
    R5 --> R6

    T5 --> Save["寫入 LocalStorage"]
    T6 --> Save
    M8 --> Save
    R6 --> Save
    Save --> Re["重新計算收支與還款清單"]
    Re --> Stop
    T3 --> Stop
```

---

## 3. UC-2 新增與分攤消費

### 3.1 循序圖

```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant List as ExpenseList
    participant Form as ExpenseForm
    participant Money as money.js
    participant App as App
    participant Hook as useLocalStorage
    participant LS as localStorage

    opt 編輯既有消費
        U->>List: 點擊鉛筆圖示
        List->>App: onEdit(expense)
        App->>App: setEditingId(expense.id)
        App->>Form: 以新的 key 重新掛載並帶入 editing
        Form-->>U: 載入資料並捲動到表單
    end

    U->>Form: 輸入項目名稱、金額並選擇付款人
    loop 每次切換分攤成員或修改金額
        U->>Form: 點擊頭像膠囊或全選按鈕
        Form->>Money: toCents(amount)
        Form->>Money: splitAmount(cents, ids)
        Money-->>Form: 每人分攤金額 Map
        Form-->>U: 即時顯示每人分攤
    end

    U->>Form: 點擊新增消費或儲存變更
    Form->>Form: 驗證名稱、金額與分攤成員
    alt 驗證失敗
        Form-->>U: 顯示錯誤訊息
    else 驗證通過
        Form->>App: onSave(payload)
        alt 新增模式
            App->>Hook: setData 加入新 Expense
            App-->>U: Toast 已新增消費
            Form->>Form: reset() 清空並恢復全選
        else 編輯模式
            App->>Hook: setData 更新該筆 Expense
            App->>App: setEditingId(null)
            App-->>U: Toast 已更新消費紀錄
        end
        Hook->>LS: setItem(key, JSON)
        App->>List: 以新的 expenses 重新渲染
        List-->>U: 顯示最新消費紀錄
    end
```

### 3.2 活動圖

```mermaid
flowchart TD
    S(("開始")) --> P{"已有成員?"}
    P -->|否| P1["顯示「請先新增成員」"]
    P1 --> Stop(("結束"))
    P -->|是| Mode{"使用者要做什麼?"}

    Mode -->|新增| N1["表單預設<br/>付款人為第一位成員<br/>分攤成員全選"]
    Mode -->|編輯| E1["點擊鉛筆圖示<br/>載入資料並捲動到表單"]
    Mode -->|刪除| D1["點擊垃圾桶圖示"]

    N1 --> I1["輸入項目名稱與金額"]
    E1 --> I1
    I1 --> I2["選擇付款人"]
    I2 --> I3["點擊頭像膠囊切換分攤成員<br/>或一鍵全選、取消全選"]
    I3 --> I4["splitAmount 即時試算每人分攤"]
    I4 --> I5{"繼續調整?"}
    I5 -->|是| I3
    I5 -->|否| Sub["點擊送出"]

    Sub --> V1{"名稱為空白?"}
    V1 -->|是| Err["顯示對應的錯誤訊息"]
    Err --> I1
    V1 -->|否| V2{"金額大於 0?"}
    V2 -->|否| Err
    V2 -->|是| V3{"至少 1 位分攤成員?"}
    V3 -->|否| Err
    V3 -->|是| V4{"編輯模式?"}
    V4 -->|否| Add["新增消費<br/>顯示「已新增消費」<br/>重置表單"]
    V4 -->|是| Upd["更新消費<br/>顯示「已更新消費紀錄」<br/>結束編輯模式"]

    D1 --> D2{"確認刪除?"}
    D2 -->|否| Stop
    D2 -->|是| D3["刪除該筆消費"]

    Add --> Save["寫入 LocalStorage"]
    Upd --> Save
    D3 --> Save
    Save --> Re["重新計算統計、收支與還款清單"]
    Re --> Stop
```

---

## 4. UC-3 計算最小轉帳結算與匯出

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
    participant Sum as summaryText.js
    participant Clip as clipboard.js
    participant OS as 系統剪貼簿

    Note over App: members 或 expenses 變更時由 useMemo 觸發
    App->>Settle: computeBalances(members, expenses)
    loop 每一筆消費
        Settle->>Money: toCents(amount)
        Settle->>Money: splitAmount(cents, participants)
        Money-->>Settle: 每人分攤金額
        Settle->>Settle: 累加 paid 與 owed
    end
    Settle-->>App: Balance 陣列，net 等於 paid 減 owed

    App->>Settle: minimizeTransfers(id 與 net)
    Settle->>Settle: 排除 net 為 0 的成員
    alt 非零人數不超過 16
        Settle->>Settle: 位元 DP 找出最多零和子群組
        Settle->>Settle: 回溯切出子群組
        Settle->>Settle: 各群組內 greedySettle
    else 超過 16 人
        Settle->>Settle: 全體 greedySettle
    end
    Settle-->>App: Transfer 陣列
    App->>BC: balances
    BC-->>U: 顯示墊付、應付與淨餘額
    App->>SC: transfers
    SC-->>U: 顯示還款清單與最少轉帳筆數

    U->>SC: 點擊一鍵複製分帳明細
    SC->>App: onCopy()
    App->>Sum: buildSummaryText(title, members, expenses, transfers)
    Sum->>Money: formatMoney(cents)
    Sum-->>App: 純文字明細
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
    S(("開始")) --> T["成員或消費資料變更"]
    T --> H{"有消費紀錄?"}
    H -->|否| Empty["顯示空狀態引導<br/>停用複製按鈕"]
    Empty --> Stop(("結束"))

    H -->|是| C1["逐筆以 toCents 轉成整數分"]
    C1 --> C2["付款人墊付加上全額<br/>分攤成員應付加上 splitAmount 分攤額"]
    C2 --> C3["淨餘額 = 墊付 − 應付"]
    C3 --> C4["排除淨餘額為 0 的成員"]
    C4 --> Z{"還有非零餘額的成員?"}
    Z -->|否| Clear["還款清單為空<br/>顯示「大家都結清了！」"]
    Z -->|是| N{"非零人數 n ≤ 16?"}
    N -->|是| DP["位元 DP 計算每個子集合的餘額總和<br/>找出最多的零和子群組"]
    DP --> BT["回溯切出各子群組"]
    BT --> G1["各群組內貪婪配對<br/>欠最多者還給應收最多者"]
    N -->|否| G2["全體貪婪配對"]
    G1 --> Show["顯示個人收支與還款清單"]
    G2 --> Show
    Clear --> Show

    Show --> Ask{"使用者點擊複製?"}
    Ask -->|否| Stop
    Ask -->|是| B["buildSummaryText 產生純文字明細"]
    B --> Sec{"HTTPS 安全環境?"}
    Sec -->|是| W1["navigator.clipboard.writeText"]
    Sec -->|否| W2["隱藏 textarea 搭配 execCommand"]
    W1 --> OK{"複製成功?"}
    W2 --> OK
    OK -->|是| Y["按鈕顯示「已複製！」2 秒"]
    Y --> Paste["使用者貼到 LINE 群組"]
    Paste --> Stop
    OK -->|否| X["Toast 提示複製失敗"]
    X --> Stop
```
