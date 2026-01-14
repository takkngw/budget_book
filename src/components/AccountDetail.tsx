import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { excelService } from '../services/ExcelService';
import { BudgetUtils } from '../utils/budgetUtils';
import type { BudgetBookData, Transaction, Account } from '../types';
import { Loader2, ArrowLeft } from 'lucide-react';
import { TransactionItem } from './TransactionItem';

export const AccountDetail = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const [data, setData] = useState<BudgetBookData | null>(null);
    const [loading, setLoading] = useState(true);
    const [account, setAccount] = useState<Account | null>(null);

    useEffect(() => {
        loadData();
    }, [id]);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        setData(fileData);

        if (fileData && id) {
            const foundAccount = fileData.accounts.find(a => a.id === id);
            setAccount(foundAccount || null);
        }

        setLoading(false);
    };

    const handleDeleteTransaction = async (txId: string) => {
        if (!data) return;
        const newData = BudgetUtils.deleteTransaction(data, txId);
        setData(newData);
        if (id) {
            const foundAccount = newData.accounts.find(a => a.id === id);
            setAccount(foundAccount || null);
        }
        await excelService.saveData(newData);
    };

    const handleEditTransaction = (transaction: Transaction) => {
        navigate('/input', { state: { editTransaction: transaction, from: location.pathname } });
    };

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

    if (!account || !data) {
        return (
            <div className="container" style={{ paddingTop: '2rem', textAlign: 'center' }}>
                <p>口座が見つかりません</p>
                <button onClick={() => navigate(-1)} style={{ marginTop: '1rem', color: 'var(--color-accent)' }}>戻る</button>
            </div>
        );
    }

    // Filter transactions for this account
    // For INCOME: if accountId matches
    // For EXPENSE: if accountId matches
    // For TRANSFER: if fromAccountId matches (withdrawal) OR toAccountId matches (deposit)
    const transactions = data.transactions.filter(t => {
        // [New] Credit Card Auto-Payment Filter (Hide automatic transfers in card history)
        if (
            account.type === 'CREDIT_CARD' &&
            t.type === 'TRANSFER' &&
            t.toAccountId === account.id &&
            t.memo.includes('[自動] カード引き落とし')
        ) {
            return false;
        }

        if (t.type === 'TRANSFER') {
            return t.accountId === account.id || t.toAccountId === account.id;
        }
        return t.accountId === account.id;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Calculate monthly stats for this account? Or just show list.
    // Let's show total income/expense for this account overall from the list


    return (
        <div
            className="container"
            style={{ paddingBottom: '100px' }}
            onTouchStart={(e) => {
                const touch = e.touches[0];
                (window as any).swipeStartX = touch.clientX;
            }}
            onTouchEnd={(e) => {
                const touch = e.changedTouches[0];
                const startX = (window as any).swipeStartX;
                const dist = touch.clientX - startX;
                if (dist > 100) { // 右スワイプで戻る
                    navigate(-1);
                }
            }}
        >
            <header style={{ padding: '1rem 0', display: 'flex', alignItems: 'center' }}>
                <button onClick={() => navigate(-1)} style={{ marginRight: '1rem', padding: '0.5rem' }}>
                    <ArrowLeft size={24} />
                </button>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold', flex: 1 }}>{account.name}</h2>
            </header>

            {/* Account Summary Card */}
            <div className="card" style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem 1rem' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>現在残高</span>
                <span style={{ fontSize: '2.5rem', fontWeight: '800', fontFamily: 'monospace', letterSpacing: '-0.05em' }}>
                    ¥{account.balance.toLocaleString()}
                </span>
                {account.type === 'CREDIT_CARD' && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-danger)', marginTop: '0.5rem' }}>
                        ※ 未払い残高
                    </span>
                )}
            </div>



            <section>
                <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem', color: 'var(--color-text-secondary)' }}>履歴</h3>
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    {transactions.length === 0 ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                            取引履歴がありません
                        </div>
                    ) : (
                        transactions.map((t, index) => (
                            <TransactionItem
                                key={t.id}
                                transaction={t}
                                accounts={data.accounts} // Pass accounts for name resolution
                                onDelete={handleDeleteTransaction}
                                onEdit={handleEditTransaction}
                                isLast={index === transactions.length - 1}
                                highlightAccountId={account.id} // Optional: highlight direction
                            />
                        ))
                    )}
                </div>
            </section>
        </div>
    );
};
