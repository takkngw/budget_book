import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { excelService } from '../services/ExcelService';
import type { BudgetBookData, TransactionType, Category } from '../types';
import { Loader2, Plus, ArrowLeft, Check } from 'lucide-react';
import { BudgetUtils } from '../utils/budgetUtils';
import { motion, AnimatePresence } from 'framer-motion';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

// Haptic Feedbackヘルパー
const triggerHaptic = async () => {
    try {
        await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
        // Web環境では無視
    }
};

const triggerHapticHeavy = async () => {
    try {
        await Haptics.impact({ style: ImpactStyle.Heavy });
    } catch {
        // Web環境では無視
    }
};

export const CategorySettingsScreen = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<BudgetBookData | null>(null);
    const [activeTab, setActiveTab] = useState<TransactionType>('EXPENSE');
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);
    const [isEditMode, setIsEditMode] = useState(false);
    const hasDraggedRef = useRef(false);
    const lastHoverIndexRef = useRef<number | null>(null);
    const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        if (fileData && (!fileData.categories || fileData.categories.length === 0)) {
            const initialCats = BudgetUtils.getInitialCategories();
            fileData.categories = initialCats;
        }
        setData(fileData);
        setLoading(false);
    };

    const handleReorderCategories = async (newFiltered: Category[]) => {
        if (!data) return;
        const otherCategories = data.categories.filter(c => c.type !== activeTab);
        const updatedCategories = [...otherCategories, ...newFiltered];
        const newData = { ...data, categories: updatedCategories };
        setData(newData);
        await excelService.saveData(newData);
    };

    const enterEditMode = () => {
        triggerHapticHeavy();
        setIsEditMode(true);
    };

    const exitEditMode = () => {
        setIsEditMode(false);
        setDraggingId(null);
        setHoverIndex(null);
    };

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

    const categories = data?.categories?.filter(c => c.type === activeTab) || [];

    // ドラッグ中の表示用順序を計算
    const getDisplayOrder = () => {
        if (draggingId === null || hoverIndex === null) return categories;

        const dragIndex = categories.findIndex(c => c.id === draggingId);
        if (dragIndex === -1 || dragIndex === hoverIndex) return categories;

        const newOrder = [...categories];
        const [draggedItem] = newOrder.splice(dragIndex, 1);
        newOrder.splice(hoverIndex, 0, draggedItem);
        return newOrder;
    };

    const displayCategories = getDisplayOrder();

    return (
        <div
            className="container"
            style={{
                paddingBottom: '100px',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none'
            }}
            onTouchStart={(e) => {
                if (hasDraggedRef.current || isEditMode) return;
                const touch = e.touches[0];
                (window as any).swipeStartX = touch.clientX;
            }}
            onTouchEnd={(e) => {
                if (hasDraggedRef.current || isEditMode) {
                    hasDraggedRef.current = false;
                    return;
                }
                const touch = e.changedTouches[0];
                const startX = (window as any).swipeStartX;
                const dist = touch.clientX - startX;
                if (dist > 100) {
                    navigate('/settings');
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
                zIndex: 20
            }}>
                <button
                    onClick={() => navigate('/settings')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem', marginLeft: '-0.5rem' }}
                >
                    <ArrowLeft size={24} color="var(--color-text-primary)" />
                </button>
                <h2 style={{ fontSize: '1.2rem', fontWeight: '600', margin: 0, flex: 1 }}>カテゴリ設定</h2>

                {isEditMode && (
                    <button
                        onClick={exitEditMode}
                        style={{
                            background: 'var(--color-accent)',
                            border: 'none',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.5rem 1rem',
                            color: 'white',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            cursor: 'pointer'
                        }}
                    >
                        <Check size={18} /> 完了
                    </button>
                )}
            </header>

            {/* Tab Switcher */}
            <div style={{
                display: 'flex',
                background: 'var(--color-bg-secondary)',
                padding: '4px',
                borderRadius: 'var(--radius-lg)',
                marginBottom: '1.5rem'
            }}>
                {(['EXPENSE', 'INCOME'] as TransactionType[]).map((t) => (
                    <button
                        key={t}
                        onClick={() => {
                            setActiveTab(t);
                            exitEditMode();
                        }}
                        style={{
                            flex: 1,
                            padding: '0.6rem',
                            borderRadius: 'var(--radius-md)',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            backgroundColor: activeTab === t ? 'var(--color-bg-card)' : 'transparent',
                            color: activeTab === t ? (t === 'EXPENSE' ? 'var(--color-danger)' : 'var(--color-success)') : 'var(--color-text-secondary)',
                            boxShadow: activeTab === t ? 'var(--shadow-sm)' : 'none',
                            transition: 'all 0.2s ease',
                            border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        {t === 'EXPENSE' ? '支出' : '収入'}
                    </button>
                ))}
            </div>

            {/* ヒントテキスト */}
            {!isEditMode && (
                <p style={{
                    textAlign: 'center',
                    fontSize: '0.8rem',
                    color: 'var(--color-text-secondary)',
                    marginBottom: '1rem'
                }}>
                    長押しで並び替えモードに入ります
                </p>
            )}

            {/* Category Grid */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '1rem',
                position: 'relative'
            }}>
                <AnimatePresence>
                    {displayCategories.map((cat) => {
                        const originalIndex = categories.findIndex(c => c.id === cat.id);
                        return (
                            <CategoryCard
                                key={cat.id}
                                cat={cat}
                                originalIndex={originalIndex}
                                isDragging={draggingId === cat.id}
                                isEditMode={isEditMode}
                                categories={categories}
                                onEdit={() => {
                                    if (!isEditMode) {
                                        navigate(`/categories/${cat.id}`);
                                    }
                                }}
                                onReorder={handleReorderCategories}
                                onDragStart={() => {
                                    hasDraggedRef.current = true;
                                    setDraggingId(cat.id);
                                }}
                                onDragEnd={() => {
                                    setDraggingId(null);
                                    setHoverIndex(null);
                                    lastHoverIndexRef.current = null;
                                }}
                                onHover={(targetIndex) => {
                                    if (draggingId === cat.id) {
                                        if (lastHoverIndexRef.current !== targetIndex) {
                                            triggerHaptic();
                                            lastHoverIndexRef.current = targetIndex;
                                        }
                                        setHoverIndex(targetIndex);
                                    }
                                }}
                                onLongPress={enterEditMode}
                                longPressTimerRef={longPressTimerRef}
                            />
                        );
                    })}
                </AnimatePresence>

                {/* Add Button */}
                <button
                    onClick={() => navigate('/categories/new', { state: { type: activeTab } })}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        padding: '1rem 0',
                        background: 'transparent',
                        borderRadius: 'var(--radius-lg)',
                        border: '2px dashed var(--color-border)',
                        cursor: 'pointer',
                        color: 'var(--color-text-secondary)',
                        minHeight: '100px'
                    }}
                >
                    <Plus size={24} />
                    <span style={{ fontSize: '0.8rem', fontWeight: '500' }}>追加</span>
                </button>
            </div>
        </div>
    );
};

const CategoryCard = ({ cat, originalIndex, isDragging, isEditMode, categories, onEdit, onReorder, onDragStart, onDragEnd, onHover, onLongPress, longPressTimerRef }: {
    cat: Category,
    originalIndex: number,
    isDragging: boolean,
    isEditMode: boolean,
    categories: Category[],
    onEdit: () => void,
    onReorder: (newList: Category[]) => void,
    onDragStart: () => void,
    onDragEnd: () => void,
    onHover: (targetIndex: number) => void,
    onLongPress: () => void,
    longPressTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>
}) => {
    const hasDragged = useRef(false);

    const handlePointerDown = () => {
        if (!isEditMode) {
            // 長押し検出（500ms）
            longPressTimerRef.current = setTimeout(() => {
                onLongPress();
            }, 500);
        }
    };

    const handlePointerUp = () => {
        if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

    const handlePointerLeave = () => {
        if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

    return (
        <motion.div
            layout
            layoutId={cat.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{
                opacity: 1,
                scale: isDragging ? 1.15 : 1,
                zIndex: isDragging ? 50 : 1,
                boxShadow: isDragging ? "0 10px 25px rgba(0,0,0,0.2)" : "0 1px 2px rgba(0,0,0,0.05)",
                rotate: isEditMode && !isDragging ? [0, -1.5, 1.5, -1.5, 1.5, 0] : 0
            }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{
                layout: { type: "spring", stiffness: 400, damping: 30 },
                scale: { duration: 0.15 },
                rotate: isEditMode && !isDragging ? { duration: 0.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.1 }
            }}
            drag={isEditMode}
            dragSnapToOrigin
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            onDragStart={() => {
                hasDragged.current = true;
                onDragStart();
            }}
            onDrag={(_, info) => {
                // ドラッグ中にホバー位置を計算
                const x = info.offset.x;
                const y = info.offset.y;

                const moveX = Math.round(x / 80);
                const moveY = Math.round(y / 110);

                const targetIndex = originalIndex + moveX + (moveY * 4);
                const clampedIndex = Math.max(0, Math.min(targetIndex, categories.length - 1));
                onHover(clampedIndex);
            }}
            onDragEnd={(_, info) => {
                // ドラッグ終了時に実際の並び替えを適用
                const x = info.offset.x;
                const y = info.offset.y;

                const moveX = Math.round(x / 80);
                const moveY = Math.round(y / 110);

                if (moveX !== 0 || moveY !== 0) {
                    const newIndex = originalIndex + moveX + (moveY * 4);
                    if (newIndex >= 0 && newIndex < categories.length && newIndex !== originalIndex) {
                        const newList = [...categories];
                        const item = newList[originalIndex];
                        newList.splice(originalIndex, 1);
                        newList.splice(newIndex, 0, item);
                        onReorder(newList);
                    }
                }

                onDragEnd();

                setTimeout(() => {
                    hasDragged.current = false;
                }, 100);
            }}
            onClick={() => {
                if (hasDragged.current) return;
                if (!isEditMode) {
                    onEdit();
                }
            }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '1rem 0.5rem',
                background: 'var(--color-bg-card)',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--color-border)',
                cursor: isEditMode ? 'grab' : 'pointer',
                touchAction: isEditMode ? 'none' : 'auto'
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
                maxWidth: '100%',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden'
            }}>
                {cat.name}
            </span>
        </motion.div>
    );
};
