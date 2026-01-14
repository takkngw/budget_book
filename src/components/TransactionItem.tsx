import { motion, type PanInfo, useAnimation } from 'framer-motion';
import type { Transaction, Account } from '../types';
import { format } from 'date-fns';
import { Trash2, ArrowRight } from 'lucide-react';
import { HapticService } from '../services/HapticService';

interface TransactionItemProps {
    transaction: Transaction;
    accounts?: Account[]; // Added for resolving account names
    onDelete: (id: string) => Promise<void>;
    onEdit: (transaction: Transaction) => void;
    isLast: boolean;
    highlightAccountId?: string;
}

export const TransactionItem = ({ transaction, accounts, onDelete, onEdit, isLast, highlightAccountId }: TransactionItemProps) => {
    const controls = useAnimation();

    const handleDragEnd = async (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        const offset = info.offset.x;
        const velocity = info.velocity.x;

        // 一定以上左にスワイプされた、または速い速度でスワイプされた場合
        if (offset < -50 || velocity < -300) {
            // 削除ボタンを表示する位置（-80px）で止める
            await controls.start({ x: -80, transition: { type: 'spring', stiffness: 400, damping: 40 } });
            HapticService.selectionChanged();
        } else {
            // 元の位置に戻す
            controls.start({ x: 0, transition: { type: 'spring', stiffness: 400, damping: 40 } });
        }
    };

    const confirmDelete = async (e: React.MouseEvent) => {
        e.stopPropagation(); // 親のClickイベント（編集）を発火させない
        HapticService.warning();
        // 削除のアニメーション
        await controls.start({ x: -1000, opacity: 0, transition: { duration: 0.2 } });
        onDelete(transaction.id);
    };

    const handleEdit = () => {
        HapticService.lightTap();
        onEdit(transaction);
    };

    const isExpense = transaction.type === 'EXPENSE' || (transaction.type === 'TRANSFER' && transaction.accountId === highlightAccountId);
    const amountColor = isExpense ? 'var(--color-text-primary)' : 'var(--color-success)';
    const sign = transaction.type === 'INCOME' || (transaction.type === 'TRANSFER' && transaction.toAccountId === highlightAccountId) ? '+' : '';

    // Display Logic
    let categoryDisplay = transaction.category;

    if (transaction.type === 'TRANSFER' && accounts) {
        // [New] Simplified display for Auto Payments
        if (transaction.memo.includes('[自動] カード引き落とし')) {
            categoryDisplay = 'カード引き落とし';
        } else {
            const fromAccount = accounts.find(a => a.id === transaction.accountId);
            const toAccount = accounts.find(a => a.id === transaction.toAccountId);
            categoryDisplay = (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {fromAccount?.name || '不明'} <ArrowRight size={12} /> {toAccount?.name || '不明'}
                </span>
            ) as any;
        }
    }

    return (
        <div style={{ position: 'relative', overflow: 'hidden' }}>
            {/* Background Actions Layer */}
            <div
                onClick={confirmDelete}
                style={{
                    position: 'absolute',
                    top: 0, bottom: 0, right: 0,
                    width: '100%',
                    background: 'var(--color-danger)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    paddingRight: '1.5rem',
                    borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                    cursor: 'pointer'
                }}
            >
                <Trash2 color="white" size={20} />
            </div>

            {/* Foreground Content Layer */}
            <motion.div
                drag="x"
                dragConstraints={{ left: -80, right: 0 }}
                dragElastic={0.1}
                onDragEnd={handleDragEnd}
                animate={controls}
                style={{
                    background: 'var(--color-bg-card)',
                    position: 'relative',
                    zIndex: 10,
                    cursor: 'grab'
                }}
                whileTap={{ cursor: 'grabbing' }}
            >
                <div
                    onClick={handleEdit}
                    style={{
                        padding: '1rem',
                        borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        background: 'var(--color-bg-card)' // Ensure opacity for background hide
                    }}
                >
                    <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '2px', display: 'flex', alignItems: 'center' }}>
                            {categoryDisplay}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                            {format(new Date(transaction.date), 'M/d')} • {transaction.memo || 'メモなし'}
                        </div>
                    </div>
                    <div style={{
                        fontWeight: 'bold',
                        color: amountColor
                    }}>
                        {sign}¥{transaction.amount.toLocaleString()}
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
