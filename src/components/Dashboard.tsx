import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { excelService } from '../services/ExcelService';
import type { BudgetBookData, Transaction } from '../types';
import { TrendingUp, TrendingDown, CreditCard, Briefcase, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { TransactionItem } from './TransactionItem';
import { BudgetUtils } from '../utils/budgetUtils';

export const Dashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [data, setData] = useState<BudgetBookData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        if (fileData) {
            // 1. Check Subscriptions
            let updatedData = BudgetUtils.checkAndCreateSubscriptionTransactions(fileData);

            // 2. Check Credit Card Payments
            updatedData = BudgetUtils.checkAndCreateCreditCardPayments(updatedData);

            if (updatedData.transactions.length !== fileData.transactions.length) {
                await excelService.saveData(updatedData);
                setData(updatedData);
            } else {
                setData(fileData);
            }
        }
        setLoading(false);
    };

    const handleDeleteTransaction = async (id: string) => {
        if (!data) return;

        // Optimistic Update
        const newData = BudgetUtils.deleteTransaction(data, id);
        setData(newData); // Update UI immediately
        await excelService.saveData(newData);
    };

    const handleEditTransaction = (transaction: Transaction) => {
        navigate('/input', { state: { editTransaction: transaction, from: location.pathname } });
    };

    const handleAccountClick = (accountId: string) => {
        navigate(`/accounts/${accountId}`);
    };

    if (loading) {
        return (
            <div className="container" style={{ paddingBottom: '100px' }}>
                {/* Skeleton Header */}
                <header style={{ padding: '1rem 0 2rem' }}>
                    <div className="skeleton skeleton-text" style={{ width: '80px', marginBottom: '0.5rem' }} />
                    <div className="skeleton" style={{ height: '2.5rem', width: '180px', marginBottom: '0.5rem' }} />
                    <div className="skeleton skeleton-text" style={{ width: '200px' }} />
                </header>

                {/* Skeleton Monthly Summary */}
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
                    <div className="skeleton skeleton-card" style={{ flex: 1, height: '70px', borderRadius: 'var(--radius-xl)' }} />
                    <div className="skeleton skeleton-card" style={{ flex: 1, height: '70px', borderRadius: 'var(--radius-xl)' }} />
                </div>

                {/* Skeleton Accounts Section */}
                <div style={{ marginBottom: '2rem' }}>
                    <div className="skeleton skeleton-text" style={{ width: '100px', marginBottom: '1rem' }} />
                    <div className="skeleton skeleton-card" style={{ height: '120px', borderRadius: 'var(--radius-xl)' }} />
                </div>

                {/* Skeleton Transactions */}
                <div>
                    <div className="skeleton skeleton-text" style={{ width: '100px', marginBottom: '1rem' }} />
                    <div className="skeleton skeleton-card" style={{ height: '200px', borderRadius: 'var(--radius-xl)' }} />
                </div>
            </div>
        );
    }

    if (!data) return null;

    // --- Calculations ---
    const totalAsset = data.accounts
        .filter(a => a.type !== 'CREDIT_CARD')
        .reduce((sum, acc) => sum + acc.balance, 0);

    // [New] Calculate Adjusted Liability
    // If there is an auto-payment TODAY, we revert it visually so the user sees the 'Unpaid' amount until tomorrow.
    // Logic: Current Balance is already reduced (paid). So we ADD back the payment amount to make it more negative (liability).
    // Wait, liability is typically negative.
    // Example: Old Balance: -50000. Payment: +10000. New Balance: -40000.
    // We want to show -50000 today. So we must SUBTRACT 10000 from current balance (-40000 - 10000 = -50000).
    const todayStr = format(new Date(), 'yyyy-MM-dd');

    const totalLiability = data.accounts
        .filter(a => a.type === 'CREDIT_CARD')
        .reduce((sum, acc) => {
            let adjustedBalance = acc.balance;

            // Find today's auto payments for this card
            const todayAutoPayments = data.transactions
                .filter(t =>
                    t.type === 'TRANSFER' &&
                    t.toAccountId === acc.id &&
                    t.date === todayStr &&
                    t.memo.includes('[自動] カード引き落とし')
                )
                .reduce((total, t) => total + t.amount, 0);

            // Revert the payment (Subtract the positive incoming transfer)
            adjustedBalance -= todayAutoPayments;

            return sum + adjustedBalance;
        }, 0);

    // totalLiability is expected to be negative (debt).
    // Net Worth = Assets + Liability (e.g., 10000 + (-2000) = 8000)
    // Note: If we adjusted liability to be "more negative", Net Worth will also decrease visually for today, which is correct (money left bank, but debt "remains" visually).
    const totalBalance = totalAsset + totalLiability;

    // This Month Strings
    const now = new Date();
    const currentMonthPrefix = format(now, 'yyyy-MM');

    const thisMonthTransactions = data.transactions.filter(t => t.date.startsWith(currentMonthPrefix));

    const income = thisMonthTransactions
        .filter(t => t.type === 'INCOME')
        .reduce((sum, t) => sum + t.amount, 0);

    const expense = thisMonthTransactions
        .filter(t => t.type === 'EXPENSE')
        .reduce((sum, t) => sum + t.amount, 0);

    // Recent Transactions (Limit 10)
    const recentTransactions = [...data.transactions]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 10);

    const creditCardAccounts = data.accounts.filter(a => a.type === 'CREDIT_CARD');
    const bankAccounts = data.accounts.filter(a => a.type === 'BANK' || a.type === 'CASH' || a.type === 'E_MONEY');

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            {/* Net Worth Card - Gradient */}
            <div
                className="card card-gradient"
                style={{
                    padding: '1.5rem',
                    marginBottom: '1.5rem',
                    marginTop: '0.5rem'
                }}
            >
                <div style={{ fontSize: '0.9rem', opacity: 0.9, marginBottom: '0.25rem' }}>純資産</div>
                <div
                    className="animate-count"
                    style={{
                        fontSize: '2.5rem',
                        fontWeight: '800',
                        letterSpacing: '-0.02em',
                        marginBottom: '0.5rem'
                    }}
                >
                    ¥{totalBalance.toLocaleString()}
                </div>
                <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.85rem', opacity: 0.9 }}>
                    <div>
                        <span style={{ opacity: 0.7 }}>資産</span>
                        <span style={{ marginLeft: '0.5rem', fontWeight: '600' }}>¥{totalAsset.toLocaleString()}</span>
                    </div>
                    <div>
                        <span style={{ opacity: 0.7 }}>負債</span>
                        <span style={{ marginLeft: '0.5rem', fontWeight: '600' }}>¥{Math.abs(totalLiability).toLocaleString()}</span>
                    </div>
                </div>
            </div>

            {/* Monthly Summary - Colored Cards */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem' }}>
                <div
                    className="card"
                    style={{
                        flex: 1,
                        padding: '1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.05) 100%)',
                        borderColor: 'rgba(16, 185, 129, 0.2)'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem', color: 'var(--color-success)', fontSize: '0.85rem', fontWeight: '500' }}>
                        <TrendingUp size={16} style={{ marginRight: '4px' }} /> 今月の収入
                    </div>
                    <div className="animate-count" style={{ fontWeight: 'bold', fontSize: '1.2rem', color: 'var(--color-success)' }}>
                        +¥{income.toLocaleString()}
                    </div>
                </div>
                <div
                    className="card"
                    style={{
                        flex: 1,
                        padding: '1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(239, 68, 68, 0.05) 100%)',
                        borderColor: 'rgba(239, 68, 68, 0.2)'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem', color: 'var(--color-danger)', fontSize: '0.85rem', fontWeight: '500' }}>
                        <TrendingDown size={16} style={{ marginRight: '4px' }} /> 今月の支出
                    </div>
                    <div className="animate-count" style={{ fontWeight: 'bold', fontSize: '1.2rem', color: 'var(--color-danger)' }}>
                        -¥{expense.toLocaleString()}
                    </div>
                </div>
            </div>

            {/* Bank Accounts */}
            {bankAccounts.length > 0 && (
                <section style={{ marginBottom: '2rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem', color: 'var(--color-text-secondary)' }}>銀行・現金</h3>
                    <div className="card" style={{ padding: '0' }}>
                        {bankAccounts.map((acc, index) => (
                            <div key={acc.id}
                                onClick={() => handleAccountClick(acc.id)}
                                style={{
                                    padding: '1rem',
                                    borderBottom: index !== bankAccounts.length - 1 ? '1px solid var(--color-border)' : 'none',
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    cursor: 'pointer'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                    <div style={{
                                        width: '32px', height: '32px', borderRadius: '8px',
                                        backgroundColor: 'var(--color-bg-secondary)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '0.8rem'
                                    }}>
                                        <Briefcase size={16} color="var(--color-text-secondary)" />
                                    </div>
                                    <span style={{ fontWeight: '500' }}>{acc.name}</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                    <span style={{ fontWeight: 'bold', marginRight: '0.5rem' }}>¥{acc.balance.toLocaleString()}</span>
                                    <ChevronRight size={16} color="var(--color-text-secondary)" />
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Credit Cards Status */}
            {creditCardAccounts.length > 0 && (
                <section style={{ marginBottom: '2rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem', color: 'var(--color-text-secondary)' }}>カード利用状況</h3>
                    <div className="card" style={{ padding: '0' }}>
                        {creditCardAccounts.map((acc, index) => {
                            const unpaidPayments = data ? BudgetUtils.calculateUnpaidPayments(acc, data.transactions) : [];

                            // [New] Adjusted Balance for Display
                            let displayBalance = acc.balance;
                            const todayStr = format(new Date(), 'yyyy-MM-dd');
                            const todayAutoPayments = data ? data.transactions
                                .filter(t =>
                                    t.type === 'TRANSFER' &&
                                    t.toAccountId === acc.id &&
                                    t.date === todayStr &&
                                    t.memo.includes('[自動] カード引き落とし')
                                )
                                .reduce((total, t) => total + t.amount, 0) : 0;
                            displayBalance -= todayAutoPayments;

                            return (
                                <div key={acc.id}
                                    onClick={() => handleAccountClick(acc.id)}
                                    style={{
                                        padding: '1rem',
                                        borderBottom: index !== creditCardAccounts.length - 1 ? '1px solid var(--color-border)' : 'none',
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                                        <div style={{
                                            width: '32px', height: '32px', borderRadius: '8px',
                                            backgroundColor: 'var(--color-bg-secondary)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '0.8rem',
                                            flexShrink: 0
                                        }}>
                                            <CreditCard size={16} color="var(--color-text-secondary)" />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontWeight: '500' }}>{acc.name}</div>
                                            {unpaidPayments.length > 0 ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px' }}>
                                                    {unpaidPayments.slice(0, 2).map((p, pIndex) => (
                                                        <div key={pIndex} style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                                            {pIndex === 0 ? '次回: ' : '次々回: '} {format(p.date, 'M/d')} ¥{p.amount.toLocaleString()}
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                                    次回請求なし
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', marginLeft: '1rem' }}>
                                        <span style={{ fontWeight: 'bold', color: 'var(--color-danger)', marginRight: '0.5rem' }}>¥{Math.abs(displayBalance).toLocaleString()}</span>
                                        <ChevronRight size={16} color="var(--color-text-secondary)" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Recent Transactions */}
            <section>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--color-text-secondary)' }}>最近の取引</h3>
                    <button
                        onClick={() => navigate('/calendar')}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--color-primary)',
                            fontWeight: 'bold',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center'
                        }}
                    >
                        もっと見る <ChevronRight size={16} />
                    </button>
                </div>

                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    {recentTransactions.length === 0 ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                            データがありません
                        </div>
                    ) : (
                        recentTransactions.map((t: Transaction, index: number) => (
                            <TransactionItem
                                key={t.id}
                                transaction={t}
                                accounts={data.accounts} // Pass accounts for name resolution
                                onDelete={handleDeleteTransaction}
                                onEdit={handleEditTransaction}
                                isLast={index === recentTransactions.length - 1}
                            />
                        ))
                    )}
                </div>
                {recentTransactions.length > 0 && (
                    <p style={{ textAlign: 'center', marginTop: '1rem', color: 'var(--color-text-secondary)', fontSize: '0.8rem' }}>
                        左にスワイプして削除、タップして編集
                    </p>
                )}
            </section>
        </div>
    );
};
