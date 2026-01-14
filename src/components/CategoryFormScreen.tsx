import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { excelService } from '../services/ExcelService';
import { BudgetUtils } from '../utils/budgetUtils';
import type { BudgetBookData, TransactionType, Category } from '../types';
import { Loader2, ArrowLeft, Check, Trash2 } from 'lucide-react';
import { IconPicker } from './IconPicker';

const COLORS = [
    '#f87171', '#fb923c', '#fbbf24', '#facc15', '#a3e635', '#4ade80', '#34d399', '#2dd4bf',
    '#22d3ee', '#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#c084fc', '#e879f9', '#f472b6',
    '#fb7185', '#94a3b8'
];

export const CategoryFormScreen = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const location = useLocation();

    // Initial state from navigation state (for new category type)
    const initialType = (location.state as any)?.type || 'EXPENSE';

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [data, setData] = useState<BudgetBookData | null>(null);
    const [showIconPicker, setShowIconPicker] = useState(false);

    // Form State
    const [name, setName] = useState('');
    const [type, setType] = useState<TransactionType>(initialType);
    const [icon, setIcon] = useState('attach_money');
    const [color, setColor] = useState(COLORS[0]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        setData(fileData);

        if (id && id !== 'new') {
            const category = fileData?.categories?.find(c => c.id === id);
            if (category) {
                setName(category.name);
                setType(category.type);
                setIcon(category.icon);
                setColor(category.color || COLORS[0]);
            }
        } else {
            // New Category Defaults
            if (initialType === 'INCOME') {
                setIcon('savings');
                setColor('#34d399');
            } else {
                setIcon('restaurant');
                setColor('#f87171');
            }
        }
        setLoading(false);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !data) return;

        setSaving(true);

        const categoryData: Category = {
            id: (id && id !== 'new') ? id : crypto.randomUUID(),
            name,
            type,
            icon,
            color
        };

        let newData: BudgetBookData;
        if (id && id !== 'new') {
            newData = BudgetUtils.updateCategory(data, categoryData);
        } else {
            newData = BudgetUtils.addCategory(data, categoryData);
        }

        await excelService.saveData(newData);
        setSaving(false);
        navigate(-1);
    };

    const handleDelete = async () => {
        if (!id || !data) return;
        if (!confirm('このカテゴリを削除しますか？\n（このカテゴリに関連付けられている過去の取引は「未分類」のままになります）')) return;

        setSaving(true);
        const newData = BudgetUtils.deleteCategory(data, id);
        await excelService.saveData(newData);
        setSaving(false);
        navigate(-1);
    };

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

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
            <header style={{
                padding: '1rem 0',
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                position: 'sticky',
                top: 0,
                backgroundColor: 'var(--color-bg-primary)',
                zIndex: 10
            }}>
                <button
                    onClick={() => navigate(-1)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem', marginLeft: '-0.5rem' }}
                >
                    <ArrowLeft size={24} color="var(--color-text-primary)" />
                </button>
                <h2 style={{ fontSize: '1.2rem', fontWeight: '600', margin: 0 }}>
                    {(id && id !== 'new') ? 'カテゴリ編集' : 'カテゴリ追加'}
                </h2>
            </header>

            <form onSubmit={handleSave}>
                <div className="card">
                    {/* Name */}
                    <div style={{ padding: '1rem 0', borderBottom: '1px solid var(--color-border)' }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>カテゴリ名</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="例: 食費"
                            style={{
                                width: '100%',
                                border: 'none',
                                background: 'transparent',
                                fontSize: '1.1rem',
                                color: 'var(--color-text-primary)',
                                outline: 'none'
                            }}
                            required
                        />
                    </div>

                    {/* Type */}
                    <div style={{ padding: '1rem 0', borderBottom: '1px solid var(--color-border)' }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>収支タイプ</label>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            {(['EXPENSE', 'INCOME'] as TransactionType[]).map(t => (
                                <label key={t} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    fontSize: '1rem',
                                    cursor: 'pointer'
                                }}>
                                    <input
                                        type="radio"
                                        name="type"
                                        checked={type === t}
                                        onChange={() => setType(t)}
                                        style={{ accentColor: 'var(--color-accent)' }}
                                    />
                                    {t === 'EXPENSE' ? '支出' : '収入'}
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Icon & Color Preview */}
                    <div style={{ padding: '1rem 0', display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>アイコン</label>
                            <button
                                type="button"
                                onClick={() => setShowIconPicker(true)}
                                style={{
                                    width: '64px',
                                    height: '64px',
                                    borderRadius: '50%',
                                    backgroundColor: color,
                                    border: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'white',
                                    cursor: 'pointer',
                                    boxShadow: 'var(--shadow-md)'
                                }}
                            >
                                <span className="material-symbols-rounded" style={{ fontSize: '32px' }}>{icon}</span>
                            </button>
                        </div>

                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>カラー</label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                {COLORS.map(c => (
                                    <button
                                        key={c}
                                        type="button"
                                        onClick={() => setColor(c)}
                                        style={{
                                            width: '24px',
                                            height: '24px',
                                            borderRadius: '50%',
                                            backgroundColor: c,
                                            border: color === c ? '2px solid var(--color-text-primary)' : 'none',
                                            cursor: 'pointer',
                                            transition: 'transform 0.1s'
                                        }}
                                    />
                                ))}
                            </div>
                        </div>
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
                        backgroundColor: 'var(--color-accent)',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem'
                    }}
                    disabled={saving}
                >
                    {saving ? <Loader2 className="animate-spin" /> : <><Check size={20} /> 保存する</>}
                </button>

                {(id && id !== 'new') && (
                    <button
                        type="button"
                        onClick={handleDelete}
                        style={{
                            width: '100%',
                            marginTop: '1rem',
                            padding: '1rem',
                            color: 'var(--color-danger)',
                            background: 'transparent',
                            border: 'none',
                            fontSize: '1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem',
                            cursor: 'pointer'
                        }}
                        disabled={saving}
                    >
                        <Trash2 size={20} /> このカテゴリを削除
                    </button>
                )}
            </form>

            {showIconPicker && (
                <IconPicker
                    currentIcon={icon}
                    onSelect={(newIcon) => {
                        setIcon(newIcon);
                        setShowIconPicker(false);
                    }}
                    onClose={() => setShowIconPicker(false)}
                />
            )}
        </div>
    );
};
