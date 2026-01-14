import { useState } from 'react';
import type { Subscription, Account } from '../types';
import { BottomSheet } from './BottomSheet';
import { HapticService } from '../services/HapticService';
import { format } from 'date-fns';

interface SubscriptionFormProps {
    initialData?: Subscription;
    accounts: Account[];
    onSave: (subscription: Subscription) => void;
    onDelete: (subId: string) => void;
    onCancel: () => void;
}

export const SubscriptionForm = ({ initialData, accounts, onSave, onDelete, onCancel }: SubscriptionFormProps) => {
    const [name, setName] = useState(initialData?.name || '');
    const [amount, setAmount] = useState(initialData?.amount?.toString() || '');
    const [categoryId, setCategoryId] = useState(initialData?.categoryId || '固定費'); // Default category
    const [accountId, setAccountId] = useState(initialData?.accountId || '');
    const [paymentDay, setPaymentDay] = useState(initialData?.paymentDay?.toString() || '');

    // 開始日: 既存データがあればそれを使用、なければ今月1日をデフォルト
    const defaultStartDate = format(new Date(), 'yyyy-MM-01');
    const [startDate, setStartDate] = useState(initialData?.startDate || defaultStartDate);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !amount || !accountId || !paymentDay) return;

        const newSubscription: Subscription = {
            id: initialData?.id || crypto.randomUUID(),
            name,
            amount: Number(amount),
            categoryId,
            accountId,
            paymentDay: Number(paymentDay),
            isActive: true,
            startDate
        };

        await HapticService.success();
        onSave(newSubscription);
    };

    // 遡り月数の計算（UIに表示用）
    const calculateMonthsBack = () => {
        if (!startDate) return 0;
        const start = new Date(startDate);
        const now = new Date();
        const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
        return Math.max(0, months);
    };

    const monthsBack = calculateMonthsBack();

    return (
        <BottomSheet
            isOpen={true}
            onClose={onCancel}
            title={initialData ? 'サブスク/固定費を編集' : 'サブスク/固定費を追加'}
        >
            <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>項目名</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="例: 家賃, Netflix"
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                        required
                    />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>金額</label>
                    <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                        required
                    />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>カテゴリ</label>
                    <input
                        type="text"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        placeholder="例: 固定費, 通信費"
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                        required
                    />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>支払い元</label>
                    <select
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                        required
                    >
                        <option value="">（選択してください）</option>
                        {accounts.map(acc => (
                            <option key={acc.id} value={acc.id}>{acc.name}</option>
                        ))}
                    </select>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>支払日 (毎月)</label>
                    <select
                        value={paymentDay}
                        onChange={(e) => setPaymentDay(e.target.value)}
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                        required
                    >
                        <option value="">（選択してください）</option>
                        {[...Array(31)].map((_, i) => (
                            <option key={i + 1} value={i + 1}>{i + 1}日</option>
                        ))}
                        <option value="99">月末</option>
                    </select>
                </div>

                {/* 開始日フィールド（新規追加） */}
                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                        開始日
                        <span style={{ fontSize: '0.75rem', marginLeft: '0.5rem', color: 'var(--color-text-secondary)', opacity: 0.7 }}>
                            （いつから支払いが始まっていますか？）
                        </span>
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        style={{ width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: '1rem', backgroundColor: 'var(--color-bg-secondary)' }}
                    />
                    {monthsBack > 0 && (
                        <div style={{
                            marginTop: '0.5rem',
                            fontSize: '0.8rem',
                            color: 'var(--color-text-primary)',
                            backgroundColor: 'var(--color-bg-secondary)',
                            border: '1px solid var(--color-border)',
                            padding: '0.5rem 0.75rem',
                            borderRadius: 'var(--radius-md)'
                        }}>
                            💡 過去 {monthsBack} ヶ月分の取引が自動生成されます
                        </div>
                    )}
                </div>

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
                            if (window.confirm('この固定費・サブスクを削除してもよろしいですか？\n（過去の取引履歴は残ります）')) {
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
                        削除する
                    </button>
                )}
            </form>
        </BottomSheet>
    );
};
