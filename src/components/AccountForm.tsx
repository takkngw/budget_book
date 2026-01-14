import { useState, useMemo } from 'react';
import type { Account, AccountType } from '../types';
import { BottomSheet } from './BottomSheet';
import { HapticService } from '../services/HapticService';
import { BudgetUtils } from '../utils/budgetUtils';
import { format } from 'date-fns';

interface AccountFormProps {
    initialData?: Account;
    existingAccounts: Account[];
    onSave: (account: Account, initialExpressions?: { amount: number, offset: number }[]) => void;
    onDelete: (accountId: string) => void;
    onCancel: () => void;
}

export const AccountForm = ({ initialData, existingAccounts, onSave, onDelete, onCancel }: AccountFormProps) => {
    const [name, setName] = useState(initialData?.name || '');
    const [type, setType] = useState<AccountType>(initialData?.type || 'BANK');
    const [balance, setBalance] = useState(initialData?.balance?.toString() || '0');

    // For Credit Card
    const [closingDay, setClosingDay] = useState(initialData?.closingDay?.toString() || '');
    const [paymentDay, setPaymentDay] = useState(initialData?.paymentDay?.toString() || '');
    const [paymentDayShift, setPaymentDayShift] = useState<'BEFORE' | 'AFTER' | 'NONE'>(initialData?.paymentDayShift || 'NONE');
    const [linkedBankAccountId, setLinkedBankAccountId] = useState(initialData?.linkedBankAccountId || '');

    // Multi-payment initial inputs
    const [nextPaymentAmount, setNextPaymentAmount] = useState('');
    const [afterNextPaymentAmount, setAfterNextPaymentAmount] = useState('');

    const bankAccounts = existingAccounts ? existingAccounts.filter(a => a.type === 'BANK') : [];

    // 期間表示用の計算（クレジットカード新規作成時）
    const paymentPeriodInfo = useMemo(() => {
        if (type !== 'CREDIT_CARD' || !closingDay || !paymentDay) {
            return { next: null, afterNext: null };
        }

        // 仮のアカウントオブジェクトを作成して期間計算
        const tempAccount: Account = {
            id: 'temp',
            name: 'temp',
            type: 'CREDIT_CARD',
            balance: 0,
            closingDay: Number(closingDay),
            paymentDay: Number(paymentDay),
            paymentDayShift: paymentDayShift
        };

        const nextStartDate = BudgetUtils.getTargetDateForPaymentOffset(tempAccount, 0);
        const afterNextStartDate = BudgetUtils.getTargetDateForPaymentOffset(tempAccount, 1);

        // 利用期間の終了日を計算（締め日）
        const getEndDate = (startDate: Date | null, closingDayNum: number) => {
            if (!startDate) return null;
            const endMonth = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 1);
            const lastDayOfEndMonth = new Date(endMonth.getFullYear(), endMonth.getMonth() + 1, 0).getDate();
            const actualClosingDay = closingDayNum === 99 || closingDayNum > lastDayOfEndMonth
                ? lastDayOfEndMonth
                : closingDayNum;
            return new Date(endMonth.getFullYear(), endMonth.getMonth(), actualClosingDay);
        };

        const nextEnd = getEndDate(nextStartDate, Number(closingDay));
        const afterNextEnd = getEndDate(afterNextStartDate, Number(closingDay));

        return {
            next: nextStartDate && nextEnd ? {
                start: format(nextStartDate, 'M/d'),
                end: format(nextEnd, 'M/d')
            } : null,
            afterNext: afterNextStartDate && afterNextEnd ? {
                start: format(afterNextStartDate, 'M/d'),
                end: format(afterNextEnd, 'M/d')
            } : null
        };
    }, [type, closingDay, paymentDay, paymentDayShift]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name) return;

        let finalBalance = Number(balance);
        const initialExpressions: { amount: number, offset: number }[] = [];

        if (type === 'CREDIT_CARD' && !initialData) {
            // 新規作成時のみ、初期残高入力をトランザクションに変換する処理を優先
            // inputs: nextPaymentAmount, afterNextPaymentAmount
            const nextVal = Number(nextPaymentAmount);
            const afterNextVal = Number(afterNextPaymentAmount);

            if (nextVal > 0 || afterNextVal > 0) {
                // 初期残高は0スタートとし、トランザクションで形成する
                finalBalance = 0;
                if (nextVal > 0) initialExpressions.push({ amount: nextVal, offset: 0 });
                if (afterNextVal > 0) initialExpressions.push({ amount: afterNextVal, offset: 1 });
            }
        }

        const newAccount: Account = {
            id: initialData?.id || crypto.randomUUID(),
            name,
            type,
            balance: initialData?.balance || 0, // Always 0 for new accounts (transactions will update it)
            closingDay: type === 'CREDIT_CARD' && closingDay ? Number(closingDay) : undefined,
            paymentDay: type === 'CREDIT_CARD' && paymentDay ? Number(paymentDay) : undefined,
            paymentDayShift: type === 'CREDIT_CARD' ? paymentDayShift : undefined,
            linkedBankAccountId: type === 'CREDIT_CARD' ? linkedBankAccountId : undefined
        };

        // ハプティックフィードバック
        await HapticService.success();

        // If it's a new account and balance was input, treat it as initial transaction
        if (!initialData) {
            if (type === 'CREDIT_CARD') {
                // Existing Credit Card Logic for multi-payment
                onSave(newAccount, initialExpressions);
            } else {
                // For Bank/Cash/EMoney, treat input balance as initial transaction
                // We reuse the initialExpressions structure or add a new param.
                // Let's overload initialExpressions: if offset is -1, it means 'Initial Balance'
                if (finalBalance !== 0) {
                    initialExpressions.push({ amount: finalBalance, offset: -1 });
                }
                onSave(newAccount, initialExpressions);
            }
        } else {
            // Editing - do not create transactions
            onSave(newAccount, []);
        }
    };

    return (
        <BottomSheet
            isOpen={true}
            onClose={onCancel}
            title={initialData ? '口座を編集' : '口座を追加'}
        >
            <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>口座名</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="例: メイン銀行, 楽天カード"
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                        required
                    />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>種類</label>
                    <select
                        value={type}
                        onChange={(e) => setType(e.target.value as AccountType)}
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-card)' }}
                    >
                        <option value="BANK">銀行口座</option>
                        <option value="CREDIT_CARD">クレジットカード</option>
                        <option value="CASH">現金</option>
                        <option value="E_MONEY">電子マネー</option>
                    </select>
                </div>

                {type === 'CREDIT_CARD' && bankAccounts.length > 0 && (
                    <div style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>引き落とし口座</label>
                        <select
                            value={linkedBankAccountId}
                            onChange={(e) => setLinkedBankAccountId(e.target.value)}
                            style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-card)' }}
                        >
                            <option value="">（選択してください）</option>
                            {bankAccounts.map(acc => (
                                <option key={acc.id} value={acc.id}>{acc.name}</option>
                            ))}
                        </select>
                    </div>
                )}

                {type === 'CREDIT_CARD' && !initialData ? (
                    <div style={{ marginBottom: '1rem', padding: '1rem', backgroundColor: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                        <label style={{ display: 'block', marginBottom: '0.8rem', fontSize: '0.9rem', fontWeight: 'bold' }}>初期未払い設定 (概算)</label>

                        <div style={{ marginBottom: '0.8rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                                次回引き落とし予定額
                                {paymentPeriodInfo.next && (
                                    <span style={{
                                        display: 'block',
                                        fontSize: '0.75rem',
                                        color: 'var(--color-accent)',
                                        marginTop: '0.2rem'
                                    }}>
                                        📅 利用期間: {paymentPeriodInfo.next.start} ~ {paymentPeriodInfo.next.end}
                                    </span>
                                )}
                            </label>
                            <input
                                type="number"
                                value={nextPaymentAmount}
                                onChange={(e) => setNextPaymentAmount(e.target.value)}
                                placeholder="0"
                                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                                次々回引き落とし予定額 (集計中など)
                                {paymentPeriodInfo.afterNext && (
                                    <span style={{
                                        display: 'block',
                                        fontSize: '0.75rem',
                                        color: 'var(--color-accent)',
                                        marginTop: '0.2rem'
                                    }}>
                                        📅 利用期間: {paymentPeriodInfo.afterNext.start} ~ {paymentPeriodInfo.afterNext.end}
                                    </span>
                                )}
                            </label>
                            <input
                                type="number"
                                value={afterNextPaymentAmount}
                                onChange={(e) => setAfterNextPaymentAmount(e.target.value)}
                                placeholder="0"
                                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}
                            />
                        </div>
                    </div>
                ) : !initialData ? (
                    <div style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                            {type === 'CREDIT_CARD' ? '現在の未払い合計残高' : '現在の残高'}
                        </label>
                        <input
                            type="number"
                            value={balance}
                            onChange={(e) => setBalance(e.target.value)}
                            placeholder="0"
                            style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem' }}
                        />
                    </div>
                ) : null}

                {type === 'CREDIT_CARD' && (
                    <>
                        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                            <div style={{ flex: 1 }}>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>締め日</label>
                                <select
                                    value={closingDay}
                                    onChange={(e) => setClosingDay(e.target.value)}
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-card)' }}
                                >
                                    <option value="">未設定</option>
                                    {[...Array(31)].map((_, i) => (
                                        <option key={i + 1} value={i + 1}>{i + 1}日</option>
                                    ))}
                                    <option value="99">月末</option>
                                </select>
                            </div>
                            <div style={{ flex: 1 }}>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>支払日</label>
                                <select
                                    value={paymentDay}
                                    onChange={(e) => setPaymentDay(e.target.value)}
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-card)' }}
                                >
                                    <option value="">未設定</option>
                                    {[...Array(31)].map((_, i) => (
                                        <option key={i + 1} value={i + 1}>{i + 1}日</option>
                                    ))}
                                    <option value="99">月末</option>
                                </select>
                            </div>
                        </div>

                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>支払日が土日祝の場合</label>
                            <select
                                value={paymentDayShift}
                                onChange={(e) => setPaymentDayShift(e.target.value as 'BEFORE' | 'AFTER' | 'NONE')}
                                style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-card)' }}
                            >
                                <option value="NONE">変更なし (当日)</option>
                                <option value="AFTER">翌営業日 (後ろ倒し)</option>
                                <option value="BEFORE">前営業日 (前倒し)</option>
                            </select>
                        </div>
                    </>
                )}

                <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: '1rem' }}
                >
                    保存
                </button>

                {initialData && (
                    <button
                        type="button"
                        onClick={() => {
                            if (window.confirm('この口座を削除してもよろしいですか？\n関連するすべての取引履歴も削除されます。')) {
                                onDelete(initialData.id);
                            }
                        }}
                        style={{
                            width: '100%',
                            marginTop: '1.5rem',
                            padding: '0.8rem',
                            borderRadius: 'var(--radius-md)',
                            border: '1px solid var(--color-danger)',
                            color: 'var(--color-danger)',
                            backgroundColor: 'transparent',
                            fontSize: '0.9rem',
                            fontWeight: '600'
                        }}
                    >
                        口座を削除
                    </button>
                )}
            </form>
        </BottomSheet>
    );
};
