import { X, Settings } from 'lucide-react';
import type { Category, TransactionType } from '../types';
import { useNavigate } from 'react-router-dom';

interface CategorySelectionModalProps {
    categories: Category[];
    currentCategoryId: string | null;
    type: TransactionType;
    onSelect: (category: Category) => void;
    onClose: () => void;
}

export const CategorySelectionModal = ({ categories, currentCategoryId, type, onSelect, onClose }: CategorySelectionModalProps) => {
    const navigate = useNavigate();
    const filteredCategories = categories.filter(c => c.type === type);

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'flex-end', // Bottom sheet style
            justifyContent: 'center',
        }} onClick={onClose}>
            <div style={{
                backgroundColor: 'var(--color-bg-card)',
                borderTopLeftRadius: 'var(--radius-lg)',
                borderTopRightRadius: 'var(--radius-lg)',
                width: '100%',
                maxWidth: '500px',
                height: '70vh',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: 'var(--shadow-lg)',
                animation: 'slideUp 0.3s ease-out'
            }} onClick={e => e.stopPropagation()}>

                <div style={{
                    padding: '1rem',
                    borderBottom: '1px solid var(--color-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600' }}>カテゴリ選択</h3>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                            onClick={() => {
                                onClose(); // Close modal first
                                navigate('/categories');
                            }}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                padding: '0.5rem',
                                color: 'var(--color-text-secondary)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                fontSize: '0.8rem'
                            }}
                        >
                            <Settings size={18} />
                            設定
                        </button>
                        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem' }}>
                            <X size={24} color="var(--color-text-secondary)" />
                        </button>
                    </div>
                </div>

                <div style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '1rem',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '1rem',
                    alignContent: 'start'
                }}>
                    {filteredCategories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => onSelect(cat)}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.75rem 0.25rem',
                                background: currentCategoryId === cat.id ? 'var(--color-bg-secondary)' : 'transparent',
                                borderRadius: 'var(--radius-md)',
                                border: currentCategoryId === cat.id ? `1px solid ${cat.color}` : '1px solid transparent',
                                cursor: 'pointer'
                            }}
                        >
                            <div style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '50%',
                                backgroundColor: cat.color ? `${cat.color}20` : 'var(--color-bg-secondary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: cat.color || 'var(--color-text-primary)'
                            }}>
                                <span className="material-symbols-rounded" style={{ fontSize: '28px' }}>
                                    {cat.icon}
                                </span>
                            </div>
                            <span style={{
                                fontSize: '0.75rem',
                                fontWeight: '500',
                                color: 'var(--color-text-primary)',
                                textAlign: 'center',
                                wordBreak: 'break-all',
                                lineHeight: '1.1'
                            }}>
                                {cat.name}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
            <style>{`
                @keyframes slideUp {
                    from { transform: translateY(100%); }
                    to { transform: translateY(0); }
                }
            `}</style>
        </div>
    );
};
