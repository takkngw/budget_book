import type { BudgetBookData, Transaction, Account, Category } from '../types';
import { DateUtils } from './dateUtils';
import { addMonths, subMonths, startOfDay, endOfDay, isAfter, isBefore, isEqual, parseISO, format, differenceInMonths } from 'date-fns';

export const BudgetUtils = {
    /**
     * 新しい取引を追加したデータを返す
     */
    addTransaction(data: BudgetBookData, transaction: Transaction): BudgetBookData {
        const newTransactions = [...data.transactions, transaction];
        const newAccounts = this.updateAccountBalance(data.accounts, transaction.accountId, transaction.amount, transaction.type, 'ADD', transaction.toAccountId);

        return {
            ...data,
            transactions: newTransactions,
            accounts: newAccounts
        };
    },

    /**
     * 取引を削除したデータを返す
     */
    deleteTransaction(data: BudgetBookData, transactionId: string): BudgetBookData {
        const transaction = data.transactions.find(t => t.id === transactionId);
        if (!transaction) return data;

        const newTransactions = data.transactions.filter(t => t.id !== transactionId);
        // 削除時は、追加時と逆の計算を行う (REVERT)
        const newAccounts = this.updateAccountBalance(data.accounts, transaction.accountId, transaction.amount, transaction.type, 'REVERT', transaction.toAccountId);

        return {
            ...data,
            transactions: newTransactions,
            accounts: newAccounts
        };
    },

    /**
     * 取引を更新したデータを返す
     * (古い取引を削除して新しい取引を追加する形で実装)
     */
    updateTransaction(data: BudgetBookData, newTransaction: Transaction): BudgetBookData {
        // 1. Revert old transaction
        const oldTransaction = data.transactions.find(t => t.id === newTransaction.id);
        let currentData = data;

        if (oldTransaction) {
            currentData = this.deleteTransaction(currentData, oldTransaction.id);
        }

        // 2. Add new transaction
        return this.addTransaction(currentData, newTransaction);
    },

    /**
     * 口座残高を計算して更新するヘルパー
     */
    updateAccountBalance(accounts: Account[], accountId: string, amount: number, type: 'INCOME' | 'EXPENSE' | 'TRANSFER', action: 'ADD' | 'REVERT', toAccountId?: string): Account[] {
        return accounts.map(acc => {
            let newBalance = acc.balance;
            const sign = action === 'ADD' ? 1 : -1;

            if (acc.id === accountId) {
                if (type === 'INCOME') {
                    newBalance += amount * sign;
                } else if (type === 'EXPENSE') {
                    newBalance -= amount * sign;
                } else if (type === 'TRANSFER') {
                    // Source account: Decrease balance
                    newBalance -= amount * sign;
                }
            } else if (type === 'TRANSFER' && acc.id === toAccountId) {
                // Destination account: Increase balance
                newBalance += amount * sign;
            }

            return { ...acc, balance: newBalance };
        });
    },

    /**
     * サブスクリプションの自動生成チェック
     * startDateから現在までの支払日が到来しており、かつ未登録の場合にトランザクションを作成する
     */
    checkAndCreateSubscriptionTransactions(data: BudgetBookData): BudgetBookData {
        if (!data.subscriptions || data.subscriptions.length === 0) return data;

        const now = new Date();
        let newData = { ...data };

        for (const sub of data.subscriptions) {
            if (!sub.isActive) continue;

            // 開始日を決定（startDateがなければ前月1日をデフォルト）
            const startDate = sub.startDate
                ? parseISO(sub.startDate)
                : subMonths(new Date(now.getFullYear(), now.getMonth(), 1), 1);

            // 開始日から今日までの月数を計算
            const monthsDiff = differenceInMonths(now, startDate);

            // チェックする月のオフセットを生成（startDateの月から今月まで）
            // 念のため余裕を持って+1月先までチェック
            const checkOffsets: number[] = [];
            for (let i = -monthsDiff - 1; i <= 1; i++) {
                checkOffsets.push(i);
            }

            for (const offset of checkOffsets) {
                const checkDate = addMonths(now, offset);
                const checkYear = checkDate.getFullYear();
                const checkMonth = checkDate.getMonth() + 1;

                const targetDay = sub.paymentDay;
                let targetDate: Date;

                // Get last day of the checking month
                const lastDayOfMonth = new Date(checkYear, checkMonth, 0).getDate();

                if (targetDay === 99) {
                    // End of month setting -> always last day of month
                    targetDate = new Date(checkYear, checkMonth - 1, lastDayOfMonth);
                } else if (targetDay > lastDayOfMonth) {
                    // Specific day (e.g. 31) exceeds month days (e.g. 30) -> Next month 1st
                    targetDate = new Date(checkYear, checkMonth, 1);
                } else {
                    // Valid day
                    targetDate = new Date(checkYear, checkMonth - 1, targetDay);
                }

                // Format to YYYY-MM-DD
                const targetDateStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;

                // 開始日より前の支払いはスキップ
                if (isBefore(targetDate, startOfDay(startDate))) continue;

                // 未来の支払いはスキップ
                if (startOfDay(now) < startOfDay(targetDate)) continue;

                // Check duplicates
                const exists = data.transactions.some(t =>
                    t.date === targetDateStr &&
                    t.amount === sub.amount &&
                    t.accountId === sub.accountId &&
                    t.category === sub.categoryId // Check category ID
                );

                if (!exists) {
                    const newTx: Transaction = {
                        id: crypto.randomUUID(),
                        date: targetDateStr,
                        type: 'EXPENSE',
                        category: sub.categoryId,
                        amount: sub.amount,
                        accountId: sub.accountId,
                        memo: `[自動] ${sub.name}`,
                        createdAt: new Date().toISOString()
                    };
                    newData = this.addTransaction(newData, newTx);
                }
            }
        }

        return newData;
    },

    /**
     * クレジットカードの自動引き落とし（振替）トランザクションを作成する
     * 支払日が到来しており、リンクされた銀行口座があり、かつ未処理の場合に作成。
     */
    checkAndCreateCreditCardPayments(data: BudgetBookData): BudgetBookData {
        const creditCards = data.accounts.filter(a => a.type === 'CREDIT_CARD' && a.linkedBankAccountId);
        if (creditCards.length === 0) return data;

        const now = startOfDay(new Date());
        let newData = { ...data };

        for (const card of creditCards) {
            // 未払いの支払い予定を取得 (過去〜今日含む)
            const unpaidPayments = this.calculateUnpaidPayments(card, newData.transactions);

            for (const payment of unpaidPayments) {
                // 未来の支払いはスキップ (calculateUnpaidPaymentsは未来も返すことがあるため念のため。
                // ただしcalculateUnpaidPaymentsの実装では isBefore(pDate, now) continue なので
                // 今日以降が含まれる。ここでは「今日以前」を処理したい。)
                // 今日(now) > pDate は NG. 今日(now) >= pDate は OK.
                // isAfter(pDate, now) => pDate > now (未来) -> Skip
                if (isAfter(payment.date, now)) continue;
                if (payment.amount <= 0) continue; // Skip 0 or negative amount

                // 既に自動引き落とし取引が作成されているかチェック
                // 条件: 同一日付、同一金額、同一From/To口座、特定のメモ
                // ※金額だけだと偶然一致がありうるが、日付と口座が一致ならほぼ確実。
                // メモにマーカーを入れるのが安全。
                const paymentDateStr = format(payment.date, 'yyyy-MM-dd');

                const alreadyExists = newData.transactions.some(t =>
                    t.type === 'TRANSFER' &&
                    t.date === paymentDateStr &&
                    t.amount === payment.amount &&
                    t.accountId === card.linkedBankAccountId && // From Bank must match
                    // ToAccount check: match ID OR undefined (legacy data) provided memo matches pattern
                    (t.toAccountId === card.id || !t.toAccountId) &&
                    t.memo.includes(`[自動] カード引き落とし (${card.name})`) // Strict name check
                );

                if (alreadyExists) continue;

                // 振替取引を作成
                const newTx: Transaction = {
                    id: crypto.randomUUID(),
                    date: paymentDateStr,
                    type: 'TRANSFER',
                    category: '', // Transfer has no category usually
                    amount: payment.amount,
                    accountId: card.linkedBankAccountId!, // Verified by filter above
                    toAccountId: card.id,
                    memo: `[自動] カード引き落とし (${card.name})`,
                    createdAt: new Date().toISOString()
                };

                // Add transaction (updates balances)
                newData = this.addTransaction(newData, newTx);
            }
        }

        return newData;
    },

    /**
     * クレジットカードの未払い引き落とし情報を計算する
     * 確定済みの次回請求だけでなく、集計中の次々回請求なども含めて、
     * 「支払日が今日以降」である全ての区間を返す。
     */
    calculateUnpaidPayments(account: Account, transactions: Transaction[]): { date: Date, amount: number, startDate: Date, endDate: Date }[] {
        if (account.type !== 'CREDIT_CARD' || !account.closingDay || !account.paymentDay) return [];

        const now = startOfDay(new Date());
        const unpaidPayments: { date: Date, amount: number, startDate: Date, endDate: Date }[] = [];

        // 検索範囲: 少し前から未来まで (例: -2ヶ月 〜 +2ヶ月)
        // 支払い日ベースでループ
        const checkOffsets = [-2, -1, 0, 1, 2];

        for (const offset of checkOffsets) {
            const d = addMonths(now, offset);
            const year = d.getFullYear();
            const month = d.getMonth() + 1;

            // 1. 支払日を特定
            const pDate = DateUtils.getPaymentDate(year, month, account.paymentDay, account.paymentDayShift);

            // 2. 支払日が今日より前なら、もう支払い済みなのでスキップ
            // (今日を含むかどうかはポリシーによるが、当日朝イチならまだ未払い扱いか？ ここでは「今日支払い」も含めるように >= を意識)
            // isBefore(A, B) => A < B
            // if A < B (Before Now) -> Skipped. So Today is kept.
            if (isBefore(pDate, now)) continue;

            // 3. この支払日に対応する「締め日区間」を逆算
            // 仮定: 支払月の前月が締め月
            const paymentMonthDate = new Date(year, month - 1, 1);
            const closingMonthDate = subMonths(paymentMonthDate, 1);

            const closingYear = closingMonthDate.getFullYear();
            const closingMonth = closingMonthDate.getMonth() + 1;

            let closingDay = account.closingDay;
            const lastDayOfClosingMonth = new Date(closingYear, closingMonth, 0).getDate();
            if (closingDay === 99 || closingDay > lastDayOfClosingMonth) {
                closingDay = lastDayOfClosingMonth;
            }
            const endDate = new Date(closingYear, closingMonth - 1, closingDay);

            // Start Date
            const startMonthDate = subMonths(closingMonthDate, 1);
            const startYear = startMonthDate.getFullYear();
            const startMonth = startMonthDate.getMonth() + 1;

            let startClosingDay = account.closingDay;
            const lastDayOfStartMonth = new Date(startYear, startMonth, 0).getDate();
            if (startClosingDay === 99 || startClosingDay > lastDayOfStartMonth) {
                startClosingDay = lastDayOfStartMonth;
            }
            const prevClosingDate = new Date(startYear, startMonth - 1, startClosingDay);
            const startDate = new Date(prevClosingDate);
            startDate.setDate(startDate.getDate() + 1);

            // 4. 集計
            const targetTransactions = transactions.filter(t => {
                if (t.accountId !== account.id) return false;
                if (t.type !== 'EXPENSE') return false;

                const tDate = parseISO(t.date);
                return (isAfter(tDate, startOfDay(startDate)) || isEqual(tDate, startOfDay(startDate))) &&
                    (isBefore(tDate, endOfDay(endDate)) || isEqual(tDate, endOfDay(endDate)));
            });

            const totalAmount = targetTransactions.reduce((sum, t) => sum + t.amount, 0);

            // 支払情報を追加
            unpaidPayments.push({
                date: pDate,
                amount: totalAmount,
                startDate,
                endDate
            });
        }

        // 日付順にソート
        return unpaidPayments.sort((a, b) => a.date.getTime() - b.date.getTime());
    },

    /**
     * 指定された支払オフセット（0=直近支払い, 1=その次...）に対応する、
     * 「トランザクション登録用の基準日（利用期間の最終日など）」を返す。
     * 初期残高（未払い分）設定で使用する。
     */
    /**
     * 指定された支払オフセット（0=直近支払い, 1=その次...）に対応する、
     * 「トランザクション登録用の基準日（利用期間の最終日など）」を返す。
     * 初期残高（未払い分）設定で使用する。
     */


    // --- Category Management ---

    getInitialCategories(): Category[] {
        const defaultCategories: Omit<Category, 'id'>[] = [
            // Income
            { name: '給料', icon: 'payments', type: 'INCOME', color: '#10b981' },
            { name: '臨時収入', icon: 'savings', type: 'INCOME', color: '#34d399' },
            { name: 'その他', icon: 'attach_money', type: 'INCOME', color: '#6ee7b7' },
            // Expense
            { name: '食費', icon: 'restaurant', type: 'EXPENSE', color: '#f87171' },
            { name: '日用品', icon: 'shopping_bag', type: 'EXPENSE', color: '#fb923c' },
            { name: '交通費', icon: 'train', type: 'EXPENSE', color: '#60a5fa' },
            { name: '交際費', icon: 'groups', type: 'EXPENSE', color: '#a78bfa' },
            { name: '趣味', icon: 'sports_esports', type: 'EXPENSE', color: '#f472b6' },
            { name: '住居費', icon: 'home', type: 'EXPENSE', color: '#fbbf24' },
            { name: '通信費', icon: 'wifi', type: 'EXPENSE', color: '#2dd4bf' },
            { name: '光熱費', icon: 'bolt', type: 'EXPENSE', color: '#facc15' },
            { name: '医療費', icon: 'medical_services', type: 'EXPENSE', color: '#ef4444' },
            { name: '教育費', icon: 'school', type: 'EXPENSE', color: '#3b82f6' },
            { name: 'その他', icon: 'more_horiz', type: 'EXPENSE', color: '#94a3b8' },
        ];

        return defaultCategories.map(c => ({
            ...c,
            id: crypto.randomUUID()
        }));
    },

    addCategory(data: BudgetBookData, category: Category): BudgetBookData {
        return {
            ...data,
            categories: [...(data.categories || []), category]
        };
    },

    updateCategory(data: BudgetBookData, category: Category): BudgetBookData {
        return {
            ...data,
            categories: (data.categories || []).map(c => c.id === category.id ? category : c)
        };
    },

    deleteCategory(data: BudgetBookData, categoryId: string): BudgetBookData {
        return {
            ...data,
            categories: (data.categories || []).filter(c => c.id !== categoryId)
        };
    },

    getTargetDateForPaymentOffset(account: Account, offsetIndex: number): Date | null {
        if (!account.closingDay || !account.paymentDay) return null;

        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth() + 1;

        // 1. Determine "Next Payment Date" (Offset 0)
        let nextPaymentDate: Date;

        // Candidate payment date for this month
        let candidateDate: Date;
        const lastDayOfCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();
        if (account.paymentDay === 99 || account.paymentDay > lastDayOfCurrentMonth) {
            candidateDate = new Date(currentYear, currentMonth - 1, lastDayOfCurrentMonth);
        } else {
            candidateDate = new Date(currentYear, currentMonth - 1, account.paymentDay);
        }

        // If today is before or equal to candidate, then this month is the next payment.
        // If today is after candidate, next payment is next month.
        if (startOfDay(today) <= startOfDay(candidateDate)) {
            nextPaymentDate = candidateDate;
        } else {
            // Next month
            const nextM = new Date(candidateDate.getFullYear(), candidateDate.getMonth() + 1, 1);
            const y = nextM.getFullYear();
            const m = nextM.getMonth() + 1;
            const last = new Date(y, m, 0).getDate();
            const day = (account.paymentDay === 99 || account.paymentDay > last) ? last : account.paymentDay;
            nextPaymentDate = new Date(y, m - 1, day);
        }

        // 2. Apply Offset (0 = Next, 1 = After Next)
        const targetPaymentDate = addMonths(nextPaymentDate, offsetIndex);

        // Ensure day is correct for the target month (addMonths might clamp to end of month, but we want payment day if possible)
        const targetY = targetPaymentDate.getFullYear();
        const targetM = targetPaymentDate.getMonth() + 1;
        const targetLast = new Date(targetY, targetM, 0).getDate();
        const finalTargetDate = new Date(targetY, targetM - 1,
            (account.paymentDay === 99 || account.paymentDay > targetLast) ? targetLast : account.paymentDay
        );

        // 3. Back-calculate Usage Start Date
        // User Logic: Payment Date comes from Closing Date of Previous Month.
        // Example: Payment Jan 13 -> Closing Month Dec -> Usage Start: Nov (Closing Day + 1)
        // Shift: Payment Month M. Closing Month = M-1. Start Range Month = M-2.

        const startBaseDate = subMonths(finalTargetDate, 2);
        const startY = startBaseDate.getFullYear();
        const startBaseM = startBaseDate.getMonth() + 1;
        const startBaseLast = new Date(startY, startBaseM, 0).getDate();

        const closingDay = (account.closingDay === 99 || account.closingDay > startBaseLast) ? startBaseLast : account.closingDay;

        const prevClosingDate = new Date(startY, startBaseM - 1, closingDay);

        // Start Date is Prev Closing Date + 1
        const startDate = new Date(prevClosingDate);
        startDate.setDate(startDate.getDate() + 1);

        return startDate;
    }
};
