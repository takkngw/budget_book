import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useDragControls } from 'framer-motion';
import type { Account, BudgetBookData, Subscription } from '../types';
import { excelService } from '../services/ExcelService';
import { AccountForm } from './AccountForm';
import { SubscriptionForm } from './SubscriptionForm';
import { Briefcase, CreditCard, Wallet, Plus, ChevronRight, Loader2, Calendar, Tag, GripVertical } from 'lucide-react';
import { BudgetUtils } from '../utils/budgetUtils';
import { format } from 'date-fns';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

// Haptic Feedbackヘルパー
const triggerHaptic = async () => {
    try {
        await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
        // Web環境では無視
    }
};

export const SettingsScreen = () => {

    const [data, setData] = useState<BudgetBookData | null>(null);
    const [loading, setLoading] = useState(true);
    const [editingAccount, setEditingAccount] = useState<Account | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);

    // Account Drag State
    const [draggingAccountId, setDraggingAccountId] = useState<string | null>(null);
    const [hoverAccountIndex, setHoverAccountIndex] = useState<number | null>(null);
    const lastHoverAccountIndex = useRef<number | null>(null);

    // Subscription States
    const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null);
    const [isSubFormOpen, setIsSubFormOpen] = useState(false);

    // Subscription Drag State
    const [draggingSubId, setDraggingSubId] = useState<string | null>(null);
    const [hoverSubIndex, setHoverSubIndex] = useState<number | null>(null);
    const lastHoverSubIndex = useRef<number | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        const savedData = await excelService.loadFile();
        setData(savedData);
        setLoading(false);
    };

    const handleSaveAccount = async (account: Account, initialExpressions?: { amount: number, offset: number }[]) => {
        if (!data) return;

        const accountId = account.id || crypto.randomUUID();
        const infoAccount: Account = { ...account, id: accountId };
        const newAccounts = [...data.accounts];
        const existingIndex = newAccounts.findIndex(a => a.id === accountId);

        if (existingIndex >= 0) {
            newAccounts[existingIndex] = infoAccount;
        } else {
            newAccounts.push(infoAccount);
        }

        let newData = { ...data, accounts: newAccounts };

        if (initialExpressions && initialExpressions.length > 0) {
            for (const exp of initialExpressions) {
                if (exp.amount === 0) continue;
                if (exp.offset === -1) {
                    const newTx = {
                        id: crypto.randomUUID(),
                        date: format(new Date(), 'yyyy-MM-dd'),
                        type: (exp.amount >= 0 ? 'INCOME' : 'EXPENSE') as 'INCOME' | 'EXPENSE',
                        category: '残高調整',
                        amount: Math.abs(exp.amount),
                        accountId: accountId,
                        memo: '初期残高',
                        createdAt: new Date().toISOString()
                    };
                    newData = BudgetUtils.addTransaction(newData, newTx);
                } else {
                    const targetDate = BudgetUtils.getTargetDateForPaymentOffset(infoAccount, exp.offset);
                    if (targetDate) {
                        const newTx = {
                            id: crypto.randomUUID(),
                            date: format(targetDate, 'yyyy-MM-dd'),
                            type: 'EXPENSE' as const,
                            category: '残高調整',
                            amount: exp.amount,
                            accountId: accountId,
                            memo: '初期未払い残高',
                            createdAt: new Date().toISOString()
                        };
                        newData = BudgetUtils.addTransaction(newData, newTx);
                    }
                }
            }
        }

        setData(newData);
        setIsFormOpen(false);
        setEditingAccount(null);
        await excelService.saveData(newData);
    };

    const handleSaveSubscription = async (subscription: Subscription) => {
        if (!data) return;

        const newSubs = data.subscriptions ? [...data.subscriptions] : [];
        const existingIndex = newSubs.findIndex(s => s.id === subscription.id);

        if (existingIndex >= 0) {
            newSubs[existingIndex] = subscription;
        } else {
            newSubs.push(subscription);
        }

        const newData = { ...data, subscriptions: newSubs };
        setData(newData);
        setIsSubFormOpen(false);
        setEditingSubscription(null);
        await excelService.saveData(newData);
    };

    const handleDeleteAccount = async (accountId: string) => {
        if (!data) return;

        // アカウントの削除
        const newAccounts = data.accounts.filter(a => a.id !== accountId);

        // 関連する取引の削除
        const newTransactions = data.transactions.filter(t =>
            t.accountId !== accountId && t.toAccountId !== accountId
        );

        const newData = {
            ...data,
            accounts: newAccounts,
            transactions: newTransactions
        };

        setData(newData);
        setIsFormOpen(false);
        setEditingAccount(null);
        await excelService.saveData(newData);
    };

    const handleDeleteSubscription = async (subId: string) => {
        if (!data) return;

        const newSubs = (data.subscriptions || []).filter(s => s.id !== subId);
        const newData = { ...data, subscriptions: newSubs };

        setData(newData);
        setIsSubFormOpen(false);
        setEditingSubscription(null);
        await excelService.saveData(newData);
    };

    const openAddForm = () => {
        setEditingAccount(null);
        setIsFormOpen(true);
    };

    const openEditForm = (account: Account) => {
        setEditingAccount(account);
        setIsFormOpen(true);
    };

    const openAddSubForm = () => {
        setEditingSubscription(null);
        setIsSubFormOpen(true);
    };

    const openEditSubForm = (sub: Subscription) => {
        setEditingSubscription(sub);
        setIsSubFormOpen(true);
    };

    const handleReorderAccounts = async (newAccounts: Account[]) => {
        if (!data) return;
        const newData = { ...data, accounts: newAccounts };
        setData(newData);
        await excelService.saveData(newData);
    };

    const handleReorderSubscriptions = async (newSubs: Subscription[]) => {
        if (!data) return;
        const newData = { ...data, subscriptions: newSubs };
        setData(newData);
        await excelService.saveData(newData);
    };

    const getIcon = (type: string) => {
        switch (type) {
            case 'BANK': return <Briefcase size={20} />;
            case 'CREDIT_CARD': return <CreditCard size={20} />;
            case 'CASH': return <Wallet size={20} />;
            default: return <Wallet size={20} />;
        }
    };

    // ドラッグ中の表示順序を計算
    const getDisplayAccounts = () => {
        const accounts = data?.accounts || [];
        if (draggingAccountId === null || hoverAccountIndex === null) return accounts;

        const dragIndex = accounts.findIndex(a => a.id === draggingAccountId);
        if (dragIndex === -1 || dragIndex === hoverAccountIndex) return accounts;

        const newOrder = [...accounts];
        const [draggedItem] = newOrder.splice(dragIndex, 1);
        newOrder.splice(hoverAccountIndex, 0, draggedItem);
        return newOrder;
    };

    const getDisplaySubscriptions = () => {
        const subs = data?.subscriptions || [];
        if (draggingSubId === null || hoverSubIndex === null) return subs;

        const dragIndex = subs.findIndex(s => s.id === draggingSubId);
        if (dragIndex === -1 || dragIndex === hoverSubIndex) return subs;

        const newOrder = [...subs];
        const [draggedItem] = newOrder.splice(dragIndex, 1);
        newOrder.splice(hoverSubIndex, 0, draggedItem);
        return newOrder;
    };

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

    const displayAccounts = getDisplayAccounts();
    const displaySubs = getDisplaySubscriptions();

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            <header style={{ padding: '1rem 0 2rem' }}>
                <h2 style={{ fontSize: '1.8rem', fontWeight: '800' }}>設定</h2>
            </header>

            <section style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', padding: '0 0.5rem' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--color-text-secondary)' }}>口座・カード管理</h3>
                    <button style={{ color: 'var(--color-accent)', fontWeight: '600', fontSize: '0.9rem' }} onClick={openAddForm}>
                        <Plus size={18} style={{ display: 'inline-block', verticalAlign: 'text-bottom' }} /> 追加
                    </button>
                </div>

                <div className="card" style={{ padding: 0, overflow: 'visible' }}>
                    {data?.accounts.length === 0 ? (
                        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                            登録された口座はありません
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <AnimatePresence>
                                {displayAccounts.map((account) => {
                                    const originalIndex = (data?.accounts || []).findIndex(a => a.id === account.id);
                                    return (
                                        <AccountItem
                                            key={account.id}
                                            account={account}
                                            originalIndex={originalIndex}
                                            isDragging={draggingAccountId === account.id}
                                            accounts={data?.accounts || []}
                                            isLast={originalIndex === (data?.accounts.length || 0) - 1}
                                            onEdit={() => openEditForm(account)}
                                            getIcon={getIcon}
                                            onReorder={handleReorderAccounts}
                                            onDragStart={() => setDraggingAccountId(account.id)}
                                            onDragEnd={() => {
                                                setDraggingAccountId(null);
                                                setHoverAccountIndex(null);
                                                lastHoverAccountIndex.current = null;
                                            }}
                                            onHover={(idx) => {
                                                if (lastHoverAccountIndex.current !== idx) {
                                                    triggerHaptic();
                                                    lastHoverAccountIndex.current = idx;
                                                }
                                                setHoverAccountIndex(idx);
                                            }}
                                        />
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            </section>

            <section style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', padding: '0 0.5rem' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--color-text-secondary)' }}>カテゴリ設定</h3>
                </div>

                <div
                    className="card"
                    onClick={() => window.location.href = '/categories'}
                    style={{ padding: 0, overflow: 'hidden', cursor: 'pointer' }}
                >
                    <div style={{
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                    }}>
                        <div style={{
                            width: '40px', height: '40px', borderRadius: '12px',
                            backgroundColor: 'var(--color-bg-secondary)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            marginRight: '1rem', color: 'var(--color-text-secondary)'
                        }}>
                            <Tag size={20} />
                        </div>
                        <div style={{ flex: 1 }}>
                            <h4 style={{ fontSize: '1rem', fontWeight: '500' }}>カテゴリ一覧・編集</h4>
                            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                                支出・収入のカテゴリを管理します
                            </p>
                        </div>
                        <ChevronRight size={18} color="var(--color-text-secondary)" />
                    </div>
                </div>
            </section>

            <section style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', padding: '0 0.5rem' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--color-text-secondary)' }}>固定費・サブスク</h3>
                    <button style={{ color: 'var(--color-accent)', fontWeight: '600', fontSize: '0.9rem' }} onClick={openAddSubForm}>
                        <Plus size={18} style={{ display: 'inline-block', verticalAlign: 'text-bottom' }} /> 追加
                    </button>
                </div>

                <div className="card" style={{ padding: 0, overflow: 'visible' }}>
                    {(!data?.subscriptions || data.subscriptions.length === 0) ? (
                        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                            登録がありません
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <AnimatePresence>
                                {displaySubs.map((sub) => {
                                    const originalIndex = (data?.subscriptions || []).findIndex(s => s.id === sub.id);
                                    return (
                                        <SubscriptionItem
                                            key={sub.id}
                                            sub={sub}
                                            originalIndex={originalIndex}
                                            isDragging={draggingSubId === sub.id}
                                            subscriptions={data?.subscriptions || []}
                                            isLast={originalIndex === (data?.subscriptions?.length || 0) - 1}
                                            onEdit={() => openEditSubForm(sub)}
                                            onReorder={handleReorderSubscriptions}
                                            onDragStart={() => setDraggingSubId(sub.id)}
                                            onDragEnd={() => {
                                                setDraggingSubId(null);
                                                setHoverSubIndex(null);
                                                lastHoverSubIndex.current = null;
                                            }}
                                            onHover={(idx) => {
                                                if (lastHoverSubIndex.current !== idx) {
                                                    triggerHaptic();
                                                    lastHoverSubIndex.current = idx;
                                                }
                                                setHoverSubIndex(idx);
                                            }}
                                        />
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            </section>

            {isFormOpen && (
                <AccountForm
                    initialData={editingAccount || undefined}
                    existingAccounts={data?.accounts || []}
                    onSave={handleSaveAccount}
                    onDelete={handleDeleteAccount}
                    onCancel={() => setIsFormOpen(false)}
                />
            )}

            {isSubFormOpen && (
                <SubscriptionForm
                    initialData={editingSubscription || undefined}
                    accounts={data?.accounts || []}
                    onSave={handleSaveSubscription}
                    onDelete={handleDeleteSubscription}
                    onCancel={() => setIsSubFormOpen(false)}
                />
            )}
        </div>
    );
};

const AccountItem = ({ account, originalIndex, isDragging, accounts, isLast, onEdit, getIcon, onReorder, onDragStart, onDragEnd, onHover }: {
    account: Account,
    originalIndex: number,
    isDragging: boolean,
    accounts: Account[],
    isLast: boolean,
    onEdit: () => void,
    getIcon: (type: string) => React.ReactNode,
    onReorder: (newList: Account[]) => void,
    onDragStart: () => void,
    onDragEnd: () => void,
    onHover: (targetIndex: number) => void
}) => {
    const hasDragged = useRef(false);
    const dragControls = useDragControls();

    return (
        <motion.div
            layout
            layoutId={`account-${account.id}`}
            initial={{ opacity: 0 }}
            animate={{
                opacity: 1,
                scale: isDragging ? 1.02 : 1,
                zIndex: isDragging ? 50 : 1,
                boxShadow: isDragging ? "0 8px 30px rgba(0,0,0,0.15)" : "none"
            }}
            exit={{ opacity: 0 }}
            transition={{
                layout: { type: "spring", stiffness: 400, damping: 30 },
                scale: { duration: 0.15 }
            }}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragSnapToOrigin
            onDragStart={() => {
                hasDragged.current = true;
                onDragStart();
            }}
            onDrag={(_, info) => {
                const moveY = Math.round(info.offset.y / 70);
                const targetIndex = originalIndex + moveY;
                const clampedIndex = Math.max(0, Math.min(targetIndex, accounts.length - 1));
                onHover(clampedIndex);
            }}
            onDragEnd={(_, info) => {
                const moveY = Math.round(info.offset.y / 70);
                if (moveY !== 0) {
                    const newIndex = originalIndex + moveY;
                    if (newIndex >= 0 && newIndex < accounts.length && newIndex !== originalIndex) {
                        const newList = [...accounts];
                        const item = newList[originalIndex];
                        newList.splice(originalIndex, 1);
                        newList.splice(newIndex, 0, item);
                        onReorder(newList);
                    }
                }
                onDragEnd();
                setTimeout(() => { hasDragged.current = false; }, 100);
            }}
            style={{
                padding: '1rem',
                display: 'flex',
                alignItems: 'center',
                borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                backgroundColor: isDragging ? 'var(--color-bg-secondary)' : 'var(--color-bg-card)',
                cursor: 'default'
            }}
        >
            <div
                onPointerDown={(e) => dragControls.start(e)}
                style={{ cursor: 'grab', marginRight: '0.5rem', color: 'var(--color-text-secondary)', padding: '0.5rem', touchAction: 'none' }}
            >
                <GripVertical size={20} />
            </div>

            <div
                onClick={() => { if (!hasDragged.current) onEdit(); }}
                style={{ display: 'flex', alignItems: 'center', flex: 1, cursor: 'pointer' }}
            >
                <div style={{
                    width: '40px', height: '40px', borderRadius: '12px',
                    backgroundColor: 'var(--color-bg-secondary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginRight: '1rem', color: 'var(--color-text-secondary)'
                }}>
                    {getIcon(account.type)}
                </div>
                <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: '1rem', fontWeight: '500' }}>{account.name}</h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                        {account.type === 'CREDIT_CARD' ? 'クレジットカード' : '銀行・現金'}
                    </p>
                </div>
                <ChevronRight size={18} color="var(--color-text-secondary)" />
            </div>
        </motion.div>
    );
};

const SubscriptionItem = ({ sub, originalIndex, isDragging, subscriptions, isLast, onEdit, onReorder, onDragStart, onDragEnd, onHover }: {
    sub: Subscription,
    originalIndex: number,
    isDragging: boolean,
    subscriptions: Subscription[],
    isLast: boolean,
    onEdit: () => void,
    onReorder: (newList: Subscription[]) => void,
    onDragStart: () => void,
    onDragEnd: () => void,
    onHover: (targetIndex: number) => void
}) => {
    const hasDragged = useRef(false);
    const dragControls = useDragControls();

    return (
        <motion.div
            layout
            layoutId={`sub-${sub.id}`}
            initial={{ opacity: 0 }}
            animate={{
                opacity: 1,
                scale: isDragging ? 1.02 : 1,
                zIndex: isDragging ? 50 : 1,
                boxShadow: isDragging ? "0 8px 30px rgba(0,0,0,0.15)" : "none"
            }}
            exit={{ opacity: 0 }}
            transition={{
                layout: { type: "spring", stiffness: 400, damping: 30 },
                scale: { duration: 0.15 }
            }}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragSnapToOrigin
            onDragStart={() => {
                hasDragged.current = true;
                onDragStart();
            }}
            onDrag={(_, info) => {
                const moveY = Math.round(info.offset.y / 70);
                const targetIndex = originalIndex + moveY;
                const clampedIndex = Math.max(0, Math.min(targetIndex, subscriptions.length - 1));
                onHover(clampedIndex);
            }}
            onDragEnd={(_, info) => {
                const moveY = Math.round(info.offset.y / 70);
                if (moveY !== 0) {
                    const newIndex = originalIndex + moveY;
                    if (newIndex >= 0 && newIndex < subscriptions.length && newIndex !== originalIndex) {
                        const newList = [...subscriptions];
                        const item = newList[originalIndex];
                        newList.splice(originalIndex, 1);
                        newList.splice(newIndex, 0, item);
                        onReorder(newList);
                    }
                }
                onDragEnd();
                setTimeout(() => { hasDragged.current = false; }, 100);
            }}
            style={{
                padding: '1rem',
                display: 'flex',
                alignItems: 'center',
                borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                backgroundColor: isDragging ? 'var(--color-bg-secondary)' : 'var(--color-bg-card)',
                cursor: 'default'
            }}
        >
            <div
                onPointerDown={(e) => dragControls.start(e)}
                style={{ cursor: 'grab', marginRight: '0.5rem', color: 'var(--color-text-secondary)', padding: '0.5rem', touchAction: 'none' }}
            >
                <GripVertical size={20} />
            </div>

            <div
                onClick={() => { if (!hasDragged.current) onEdit(); }}
                style={{ display: 'flex', alignItems: 'center', flex: 1, cursor: 'pointer' }}
            >
                <div style={{
                    width: '40px', height: '40px', borderRadius: '12px',
                    backgroundColor: 'var(--color-bg-secondary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginRight: '1rem', color: 'var(--color-text-secondary)'
                }}>
                    <Calendar size={20} />
                </div>
                <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: '1rem', fontWeight: '500' }}>{sub.name}</h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                        毎月{sub.paymentDay}日 • ¥{sub.amount.toLocaleString()}
                    </p>
                </div>
                <ChevronRight size={18} color="var(--color-text-secondary)" />
            </div>
        </motion.div>
    );
};
