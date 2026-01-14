import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { excelService } from '../services/ExcelService';
import type { TransactionType, Transaction, BudgetBookData, Category } from '../types';
import { Loader2, Calendar, Tag, FileText, ArrowLeftRight, Check, ArrowLeft } from 'lucide-react';
import { BudgetUtils } from '../utils/budgetUtils';
import { CategorySelectionModal } from './CategorySelectionModal';
import { HapticService } from '../services/HapticService';
import { CalculatorKeyboard } from './CalculatorKeyboard';
import { AdMobService } from '../services/AdMobService';

export const InputScreen = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const editTransaction = location.state?.editTransaction as Transaction | undefined;

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [data, setData] = useState<BudgetBookData | null>(null);

    // Form State
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [type, setType] = useState<TransactionType>('EXPENSE');
    const [amount, setAmount] = useState('');

    // Category Management
    const [categoryId, setCategoryId] = useState('');
    const [categoryName, setCategoryName] = useState(''); // Fallback or display
    const [currentCategory, setCurrentCategory] = useState<Category | null>(null);
    const [showCategoryModal, setShowCategoryModal] = useState(false);

    const [memo, setMemo] = useState('');
    const [accountId, setAccountId] = useState('');
    const [toAccountId, setToAccountId] = useState('');

    // 電卓キーボードの表示状態
    const [showCalculator, setShowCalculator] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        setData(fileData);

        if (editTransaction) {
            // Edit Mode: Populate form
            setDate(editTransaction.date);
            setType(editTransaction.type);
            setAmount(String(editTransaction.amount));
            setMemo(editTransaction.memo || '');
            setAccountId(editTransaction.accountId);

            // Set Category
            if (editTransaction.categoryId) {
                setCategoryId(editTransaction.categoryId);
                const cat = fileData?.categories?.find(c => c.id === editTransaction.categoryId);
                if (cat) setCurrentCategory(cat);
            } else {
                // Legacy: specific name matching or just set name
                setCategoryName(editTransaction.category);
                // Try to find matching category by name
                const cat = fileData?.categories?.find(c => c.name === editTransaction.category && c.type === editTransaction.type);
                if (cat) {
                    setCategoryId(cat.id);
                    setCurrentCategory(cat);
                }
            }

            if (editTransaction.type === 'TRANSFER' && editTransaction.toAccountId) {
                setToAccountId(editTransaction.toAccountId);
            }
        } else {
            // New Mode: Set default account if available
            if (fileData?.accounts && fileData.accounts.length > 0) {
                setAccountId(fileData.accounts[0].id);
                if (fileData.accounts.length > 1) {
                    setToAccountId(fileData.accounts[1].id);
                }
            }
        }

        setLoading(false);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!amount || !accountId || !data) return;
        if (type === 'TRANSFER' && !toAccountId) return;
        if (type === 'TRANSFER' && accountId === toAccountId) {
            alert('振替元と振替先には異なる口座を選択してください。');
            return;
        }

        // Validate Category for non-transfer
        let finalCategoryName = categoryName;
        const finalCategoryId = categoryId;

        if (type !== 'TRANSFER') {
            if (!finalCategoryId && !finalCategoryName) {
                // If no category selected, try 'Uncategorized' or alert?
                // Let's force selection or use a default '未分類'
                finalCategoryName = '未分類';
                // Try to find '未分類' category or similar? No, just leave ID empty if legacy fallback.
            }
            if (!finalCategoryName && currentCategory) {
                finalCategoryName = currentCategory.name;
            }
        } else {
            finalCategoryName = '振替';
        }

        setSaving(true);

        const transactionData: Transaction = {
            id: editTransaction ? editTransaction.id : crypto.randomUUID(),
            date,
            type,
            category: finalCategoryName,
            categoryId: type === 'TRANSFER' ? undefined : finalCategoryId,
            amount: Number(amount),
            accountId,
            toAccountId: type === 'TRANSFER' ? toAccountId : undefined,
            memo,
            createdAt: editTransaction ? editTransaction.createdAt : new Date().toISOString()
        };

        let newData: BudgetBookData;

        if (editTransaction) {
            newData = BudgetUtils.updateTransaction(data, transactionData);
        } else {
            newData = BudgetUtils.addTransaction(data, transactionData);
        }

        await excelService.saveData(newData);

        // 保存成功時のハプティックフィードバック
        await HapticService.success();

        // インターステイシャル広告を3回に1回表示（新規登録時のみ）
        if (!editTransaction) {
            await AdMobService.showInterstitialOnSave();
        }

        setSaving(false);
        // 保存後は前の画面に戻る
        const from = location.state?.from;
        if (from) {
            navigate(from);
        } else {
            navigate(-1);
        }
    };

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

    if (!data?.accounts || data.accounts.length === 0) {
        return (
            <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
                <p style={{ marginBottom: '1rem', color: 'var(--color-text-secondary)' }}>
                    まずは口座・カードを登録してください。
                </p>
                <button className="btn btn-primary" onClick={() => navigate('/settings')}>
                    設定画面へ
                </button>
            </div>
        );
    }

    return (
        <div
            className="container"
            style={{ paddingBottom: showCalculator ? '360px' : '100px' }}
            onClick={() => setShowCalculator(false)}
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
            <header style={{
                padding: '1rem 0 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
            }}>
                <button
                    onClick={() => navigate(-1)}
                    style={{
                        position: 'absolute',
                        left: 0,
                        background: 'none',
                        border: 'none',
                        padding: '0.5rem',
                        cursor: 'pointer'
                    }}
                >
                    <ArrowLeft size={24} color="var(--color-text-primary)" />
                </button>
                <h2 style={{ fontSize: '1.2rem', fontWeight: '600' }}>{editTransaction ? '取引編集' : '取引入力'}</h2>
            </header>

            <form onSubmit={handleSave}>
                {/* Type Switcher */}
                <div style={{
                    display: 'flex',
                    background: 'var(--color-bg-secondary)',
                    padding: '4px',
                    borderRadius: 'var(--radius-lg)',
                    marginBottom: '2rem'
                }}>
                    {(['EXPENSE', 'INCOME', 'TRANSFER'] as TransactionType[]).map((t) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => {
                                setType(t);
                                // Reset category if switching types, unless transfer
                                if (t !== type) {
                                    setCategoryId('');
                                    setCurrentCategory(null);
                                    setCategoryName('');
                                }
                            }}
                            style={{
                                flex: 1,
                                padding: '0.6rem',
                                borderRadius: 'var(--radius-md)',
                                fontWeight: '600',
                                fontSize: '0.9rem',
                                backgroundColor: type === t ? 'var(--color-bg-card)' : 'transparent',
                                color: type === t ? (t === 'EXPENSE' ? 'var(--color-danger)' : t === 'INCOME' ? 'var(--color-success)' : 'var(--color-accent)') : 'var(--color-text-secondary)',
                                boxShadow: type === t ? 'var(--shadow-sm)' : 'none',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            {t === 'EXPENSE' ? '支出' : t === 'INCOME' ? '収入' : '振替'}
                        </button>
                    ))}
                </div>

                {/* Amount Input */}
                <div
                    style={{ marginBottom: '2rem', textAlign: 'center', cursor: 'pointer' }}
                    onClick={(e) => {
                        e.stopPropagation();
                        setShowCalculator(true);
                    }}
                >
                    <label style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem', display: 'block' }}>金額</label>
                    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: '1.5rem', fontWeight: 'bold', marginRight: '0.5rem' }}>¥</span>
                        <div
                            style={{
                                fontSize: '3rem',
                                fontWeight: '700',
                                minWidth: '200px',
                                textAlign: 'center',
                                color: amount ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                                minHeight: '3.5rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderBottom: showCalculator ? '2px solid var(--color-accent)' : '2px solid transparent',
                                transition: 'border-color 0.2s ease',
                            }}
                        >
                            {amount || '0'}
                        </div>
                    </div>
                </div>

                {/* Details Card */}
                <div className="card">
                    {/* Date */}
                    <div style={{ display: 'flex', alignItems: 'center', padding: '0.8rem 0', borderBottom: '1px solid var(--color-border)' }}>
                        <Calendar size={20} color="var(--color-text-secondary)" style={{ marginRight: '1rem' }} />
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            style={{ flex: 1, border: 'none', background: 'transparent', fontSize: '1rem', color: 'var(--color-text-primary)' }}
                            required
                        />
                    </div>

                    {/* From Account */}
                    <div style={{ display: 'flex', alignItems: 'center', padding: '0.8rem 0', borderBottom: '1px solid var(--color-border)' }}>
                        <ArrowLeftRight size={20} color="var(--color-text-secondary)" style={{ marginRight: '1rem' }} />
                        <div style={{ minWidth: '60px', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                            {type === 'INCOME' ? '入金先' : '出金元'}
                        </div>
                        <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
                            <div style={{
                                width: '100%',
                                minHeight: '1.5rem',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-all',
                                fontSize: '1rem',
                                lineHeight: '1.5',
                                color: 'var(--color-text-primary)',
                                padding: '1px 0'
                            }}>
                                {data?.accounts.find(a => a.id === accountId)?.name}
                            </div>
                            <select
                                value={accountId}
                                onChange={(e) => setAccountId(e.target.value)}
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    opacity: 0,
                                    cursor: 'pointer'
                                }}
                                required
                            >
                                {data?.accounts.map(acc => (
                                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* To Account (TRANSFER only) */}
                    {type === 'TRANSFER' && (
                        <div style={{ display: 'flex', alignItems: 'center', padding: '0.8rem 0', borderBottom: '1px solid var(--color-border)' }}>
                            <ArrowLeftRight size={20} color="var(--color-text-secondary)" style={{ marginRight: '1rem', opacity: 0 }} />
                            <div style={{ minWidth: '60px', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                                振替先
                            </div>
                            <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
                                <div style={{
                                    width: '100%',
                                    minHeight: '1.5rem',
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-all',
                                    fontSize: '1rem',
                                    lineHeight: '1.5',
                                    color: toAccountId ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                                    padding: '1px 0'
                                }}>
                                    {data?.accounts.find(a => a.id === toAccountId)?.name || '選択してください'}
                                </div>
                                <select
                                    value={toAccountId}
                                    onChange={(e) => setToAccountId(e.target.value)}
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '100%',
                                        opacity: 0,
                                        cursor: 'pointer'
                                    }}
                                    required
                                >
                                    <option value="" disabled>選択してください</option>
                                    {data?.accounts.filter(a => a.id !== accountId).map(acc => (
                                        <option key={acc.id} value={acc.id}>{acc.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    {/* Category (Non-TRANSFER only) */}
                    {type !== 'TRANSFER' && (
                        <>
                            {/* 最近使ったカテゴリのショートカット */}
                            {(() => {
                                // 最近使ったカテゴリを取得（現在のtypeに一致するもの）
                                const recentCategoryIds = data?.transactions
                                    ?.filter(t => t.type === type && t.categoryId)
                                    ?.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                                    ?.map(t => t.categoryId)
                                    ?.filter((id, index, self) => id && self.indexOf(id) === index)
                                    ?.slice(0, 5) || [];

                                const recentCategories = recentCategoryIds
                                    .map(id => data?.categories?.find(c => c.id === id))
                                    .filter((c): c is Category => c !== undefined);

                                if (recentCategories.length === 0) return null;

                                return (
                                    <div style={{
                                        padding: '0.8rem 0',
                                        borderBottom: '1px solid var(--color-border)',
                                        overflowX: 'auto',
                                        WebkitOverflowScrolling: 'touch'
                                    }}>
                                        <div style={{
                                            fontSize: '0.75rem',
                                            color: 'var(--color-text-secondary)',
                                            marginBottom: '0.5rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px'
                                        }}>
                                            <Tag size={12} />
                                            最近のカテゴリ
                                        </div>
                                        <div style={{
                                            display: 'flex',
                                            gap: '0.5rem',
                                            paddingBottom: '4px'
                                        }}>
                                            {recentCategories.map(cat => (
                                                <button
                                                    key={cat.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setCategoryId(cat.id);
                                                        setCurrentCategory(cat);
                                                        setCategoryName(cat.name);
                                                    }}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        padding: '6px 12px',
                                                        borderRadius: '999px',
                                                        border: categoryId === cat.id
                                                            ? `2px solid ${cat.color || 'var(--color-accent)'}`
                                                            : '1px solid var(--color-border)',
                                                        backgroundColor: categoryId === cat.id
                                                            ? `${cat.color}15`
                                                            : 'var(--color-bg-secondary)',
                                                        cursor: 'pointer',
                                                        flexShrink: 0,
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                >
                                                    <span
                                                        className="material-symbols-rounded"
                                                        style={{
                                                            fontSize: '14px',
                                                            color: cat.color || 'var(--color-text-primary)'
                                                        }}
                                                    >
                                                        {cat.icon}
                                                    </span>
                                                    <span style={{
                                                        fontSize: '0.8rem',
                                                        fontWeight: '500',
                                                        color: 'var(--color-text-primary)',
                                                        whiteSpace: 'nowrap'
                                                    }}>
                                                        {cat.name}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* カテゴリ選択ボタン */}
                            <div style={{ display: 'flex', alignItems: 'center', padding: '0.8rem 0', borderBottom: '1px solid var(--color-border)' }}>
                                <Tag size={20} color="var(--color-text-secondary)" style={{ marginRight: '1rem' }} />
                                <button
                                    type="button"
                                    onClick={() => setShowCategoryModal(true)}
                                    style={{
                                        flex: 1,
                                        background: 'transparent',
                                        border: 'none',
                                        borderRadius: 'var(--radius-md)',
                                        padding: '0.5rem 0',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                        cursor: 'pointer',
                                        textAlign: 'left'
                                    }}
                                >
                                    {currentCategory ? (
                                        <>
                                            <div style={{
                                                width: '28px',
                                                height: '28px',
                                                borderRadius: '50%',
                                                backgroundColor: currentCategory.color ? `${currentCategory.color}20` : 'var(--color-bg-secondary)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: currentCategory.color || 'var(--color-text-primary)'
                                            }}>
                                                <span className="material-symbols-rounded" style={{ fontSize: '18px' }}>
                                                    {currentCategory.icon}
                                                </span>
                                            </div>
                                            <span style={{ fontSize: '1rem', color: 'var(--color-text-primary)' }}>{currentCategory.name}</span>
                                        </>
                                    ) : (
                                        <span style={{ fontSize: '1rem', color: 'var(--color-text-secondary)' }}>カテゴリを選択</span>
                                    )}
                                </button>
                            </div>
                        </>
                    )}

                    {/* Memo */}
                    <div style={{ display: 'flex', alignItems: 'center', padding: '0.8rem 0' }}>
                        <FileText size={20} color="var(--color-text-secondary)" style={{ marginRight: '1rem' }} />
                        <input
                            type="text"
                            value={memo}
                            onChange={(e) => setMemo(e.target.value)}
                            onFocus={() => setShowCalculator(false)}
                            placeholder="メモ"
                            style={{ flex: 1, border: 'none', background: 'transparent', fontSize: '1rem', color: 'var(--color-text-primary)' }}
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    className="btn btn-primary"
                    style={{
                        width: '100%',
                        marginTop: '2rem',
                        padding: '1rem',
                        fontSize: '1.1rem',
                        backgroundColor: type === 'EXPENSE' ? 'var(--color-danger)' : type === 'INCOME' ? 'var(--color-success)' : 'var(--color-accent)',
                        color: 'white'
                    }}
                    disabled={saving}
                >
                    {saving ? <Loader2 className="animate-spin" /> : <><Check size={20} style={{ marginRight: '0.5rem' }} /> {editTransaction ? '更新する' : '登録する'}</>}
                </button>
            </form>

            {showCategoryModal && data?.categories && (
                <CategorySelectionModal
                    categories={data.categories}
                    currentCategoryId={categoryId}
                    type={type}
                    onSelect={(cat) => {
                        setCategoryId(cat.id);
                        setCurrentCategory(cat);
                        setCategoryName(cat.name);
                        setShowCategoryModal(false);
                    }}
                    onClose={() => setShowCategoryModal(false)}
                />
            )}

            {/* カスタム電卓キーボード */}
            {showCalculator && (
                <CalculatorKeyboard
                    value={amount}
                    onChange={setAmount}
                    onDone={() => setShowCalculator(false)}
                />
            )}
        </div>
    );
};

















