import { useState, useEffect, useMemo } from 'react';
import { excelService } from '../services/ExcelService';
import type { BudgetBookData } from '../types';
import { Loader2, PieChart as PieIcon, ChevronLeft, ChevronRight, Play, Lock, Clock } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, startOfYear, endOfYear, parseISO, isWithinInterval, subMonths } from 'date-fns';
import { ja } from 'date-fns/locale';
import { motion, AnimatePresence, type PanInfo } from 'framer-motion';
import { AdMobService } from '../services/AdMobService';

type PeriodType = 'MONTH' | 'YEAR';

export const GraphScreen = () => {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<BudgetBookData | null>(null);
    const [periodType, setPeriodType] = useState<PeriodType>('MONTH');
    const [currentDate, setCurrentDate] = useState(new Date());
    const [slideDirection, setSlideDirection] = useState<'left' | 'right' | null>(null);

    // ロック解除状態
    const [isUnlocked, setIsUnlocked] = useState(AdMobService.isGraphUnlocked());
    const [loadingAd, setLoadingAd] = useState(false);
    const [remainingMinutes, setRemainingMinutes] = useState(AdMobService.getGraphUnlockRemainingMinutes());

    useEffect(() => {
        loadData();
    }, []);

    // ロック解除状態を定期的にチェック
    useEffect(() => {
        const interval = setInterval(() => {
            const unlocked = AdMobService.isGraphUnlocked();
            setIsUnlocked(unlocked);
            setRemainingMinutes(AdMobService.getGraphUnlockRemainingMinutes());
        }, 60000); // 1分ごとにチェック

        return () => clearInterval(interval);
    }, []);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        setData(fileData);
        setLoading(false);
    };

    const handlePrev = () => {
        setSlideDirection('right');
        if (periodType === 'MONTH') {
            const newDate = new Date(currentDate);
            newDate.setMonth(newDate.getMonth() - 1);
            setCurrentDate(newDate);
        } else {
            const newDate = new Date(currentDate);
            newDate.setFullYear(newDate.getFullYear() - 1);
            setCurrentDate(newDate);
        }
    };

    const handleNext = () => {
        setSlideDirection('left');
        if (periodType === 'MONTH') {
            const newDate = new Date(currentDate);
            newDate.setMonth(newDate.getMonth() + 1);
            setCurrentDate(newDate);
        } else {
            const newDate = new Date(currentDate);
            newDate.setFullYear(newDate.getFullYear() + 1);
            setCurrentDate(newDate);
        }
    };

    // スワイプ処理
    const handleSwipe = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        const swipeThreshold = 50;
        const velocityThreshold = 300;

        if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
            handleNext();
        } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
            handlePrev();
        }
    };

    // リワード広告を表示してロック解除
    const handleWatchAd = async () => {
        setLoadingAd(true);
        const rewarded = await AdMobService.showRewardAd();
        setLoadingAd(false);

        if (rewarded) {
            setIsUnlocked(true);
            setRemainingMinutes(10);
        }
    };

    // Aggregation Logic
    const { pieData, barData } = useMemo(() => {
        if (!data?.transactions) return { pieData: [], barData: [] };

        let start: Date, end: Date;
        if (periodType === 'MONTH') {
            start = startOfMonth(currentDate);
            end = endOfMonth(currentDate);
        } else {
            start = startOfYear(currentDate);
            end = endOfYear(currentDate);
        }

        const filteredTx = data.transactions.filter(t => {
            const d = parseISO(t.date);
            return isWithinInterval(d, { start, end });
        });

        const categoryMap = new Map<string, number>();
        filteredTx.forEach(t => {
            if (t.type === 'EXPENSE') {
                const catName = t.category || '未分類';
                categoryMap.set(catName, (categoryMap.get(catName) || 0) + t.amount);
            }
        });

        const pieData = Array.from(categoryMap.entries())
            .map(([name, value]) => {
                const cat = data.categories?.find(c => c.name === name && c.type === 'EXPENSE');
                return {
                    name,
                    value,
                    color: cat?.color || '#94a3b8'
                };
            })
            .sort((a, b) => b.value - a.value);

        let barData: { name: string; income: number; expense: number }[] = [];

        if (periodType === 'YEAR') {
            const months = eachMonthOfInterval({ start: startOfYear(currentDate), end: endOfYear(currentDate) });
            barData = months.map(m => {
                const mStart = startOfMonth(m);
                const mEnd = endOfMonth(m);
                const mName = format(m, 'M月', { locale: ja });

                let inc = 0, exp = 0;
                data.transactions.forEach(t => {
                    const d = parseISO(t.date);
                    if (isWithinInterval(d, { start: mStart, end: mEnd })) {
                        if (t.type === 'INCOME') inc += t.amount;
                        if (t.type === 'EXPENSE') exp += t.amount;
                    }
                });
                return { name: mName, income: inc, expense: exp };
            });
        } else {
            const chartEnd = endOfMonth(currentDate);
            const chartStart = startOfMonth(subMonths(currentDate, 5));
            const months = eachMonthOfInterval({ start: chartStart, end: chartEnd });

            barData = months.map(m => {
                const mStart = startOfMonth(m);
                const mEnd = endOfMonth(m);
                const mName = format(m, 'M月', { locale: ja });

                let inc = 0, exp = 0;
                data.transactions.forEach(t => {
                    const d = parseISO(t.date);
                    if (isWithinInterval(d, { start: mStart, end: mEnd })) {
                        if (t.type === 'INCOME') inc += t.amount;
                        if (t.type === 'EXPENSE') exp += t.amount;
                    }
                });
                return { name: mName, income: inc, expense: exp };
            });
        }

        return { pieData, barData };

    }, [data, currentDate, periodType]);

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

    // ロック画面を表示
    if (!isUnlocked) {
        return (
            <div className="container" style={{ paddingBottom: '100px' }}>
                <header style={{ padding: '1rem 0 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: '600', margin: 0 }}>分析</h2>
                </header>

                {/* ロック画面 */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '60vh',
                    textAlign: 'center',
                    padding: '2rem'
                }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--color-bg-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '1.5rem'
                    }}>
                        <Lock size={40} color="var(--color-text-secondary)" />
                    </div>

                    <h3 style={{
                        fontSize: '1.3rem',
                        fontWeight: '600',
                        marginBottom: '0.75rem',
                        color: 'var(--color-text-primary)'
                    }}>
                        分析機能はロックされています
                    </h3>

                    <p style={{
                        fontSize: '0.95rem',
                        color: 'var(--color-text-secondary)',
                        marginBottom: '2rem',
                        lineHeight: '1.6'
                    }}>
                        動画広告を視聴すると<br />
                        <strong style={{ color: 'var(--color-accent)' }}>10分間</strong>分析機能を利用できます
                    </p>

                    <button
                        onClick={handleWatchAd}
                        disabled={loadingAd}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.75rem',
                            padding: '1rem 2rem',
                            fontSize: '1.1rem',
                            fontWeight: '600',
                            backgroundColor: 'var(--color-accent)',
                            color: 'white',
                            border: 'none',
                            borderRadius: 'var(--radius-lg)',
                            cursor: loadingAd ? 'not-allowed' : 'pointer',
                            opacity: loadingAd ? 0.7 : 1,
                            transition: 'all 0.2s ease',
                            boxShadow: 'var(--shadow-md)'
                        }}
                    >
                        {loadingAd ? (
                            <Loader2 className="animate-spin" size={24} />
                        ) : (
                            <>
                                <Play size={24} fill="white" />
                                動画を視聴して解除
                            </>
                        )}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="container" style={{ paddingBottom: '100px' }}>
            <header style={{ padding: '1rem 0 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: '600', margin: 0 }}>分析</h2>
                    {/* 残り時間表示 */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        backgroundColor: 'var(--color-accent)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.75rem',
                        color: 'white',
                        fontWeight: '500'
                    }}>
                        <Clock size={12} />
                        残り{remainingMinutes}分
                    </div>
                </div>

                <div style={{ display: 'flex', background: 'var(--color-bg-secondary)', borderRadius: 'var(--radius-md)', padding: '2px' }}>
                    <button
                        onClick={() => setPeriodType('MONTH')}
                        style={{
                            padding: '0.4rem 0.8rem',
                            fontSize: '0.85rem',
                            fontWeight: '500',
                            border: 'none',
                            background: periodType === 'MONTH' ? 'var(--color-bg-card)' : 'transparent',
                            color: periodType === 'MONTH' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                            borderRadius: 'var(--radius-sm)',
                            boxShadow: periodType === 'MONTH' ? 'var(--shadow-sm)' : 'none',
                            cursor: 'pointer'
                        }}
                    >
                        月次
                    </button>
                    <button
                        onClick={() => setPeriodType('YEAR')}
                        style={{
                            padding: '0.4rem 0.8rem',
                            fontSize: '0.85rem',
                            fontWeight: '500',
                            border: 'none',
                            background: periodType === 'YEAR' ? 'var(--color-bg-card)' : 'transparent',
                            color: periodType === 'YEAR' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                            borderRadius: 'var(--radius-sm)',
                            boxShadow: periodType === 'YEAR' ? 'var(--shadow-sm)' : 'none',
                            cursor: 'pointer'
                        }}
                    >
                        年次
                    </button>
                </div>
            </header>

            {/* Date Navigator */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', marginBottom: '2rem' }}>
                <button onClick={handlePrev} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem' }}>
                    <ChevronLeft size={24} color="var(--color-text-primary)" />
                </button>
                <span style={{ fontSize: '1.1rem', fontWeight: '600', minWidth: '120px', textAlign: 'center' }}>
                    {periodType === 'MONTH' ? format(currentDate, 'yyyy年 M月', { locale: ja }) : format(currentDate, 'yyyy年', { locale: ja })}
                </span>
                <button onClick={handleNext} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem' }}>
                    <ChevronRight size={24} color="var(--color-text-primary)" />
                </button>
            </div>

            {/* Swipeable Content Area */}
            <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
                <motion.div
                    key={currentDate.toISOString()}
                    custom={slideDirection}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    variants={{
                        enter: (direction: 'left' | 'right' | null) => ({
                            x: direction === 'left' ? 100 : direction === 'right' ? -100 : 0,
                            opacity: 0
                        }),
                        center: { x: 0, opacity: 1 },
                        exit: (direction: 'left' | 'right' | null) => ({
                            x: direction === 'left' ? -100 : 100,
                            opacity: 0
                        })
                    }}
                    transition={{ duration: 0.2 }}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.2}
                    onDragEnd={handleSwipe}
                    style={{ touchAction: 'pan-y' }}
                >
                    {/* Pie Chart: Category Breakdown */}
                    <div className="card" style={{ marginBottom: '1.5rem', minHeight: '380px' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--color-text-secondary)' }}>
                            カテゴリ別支出
                        </h3>
                        <div style={{ height: '300px', width: '100%' }}>
                            {pieData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={pieData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={80}
                                            paddingAngle={2}
                                            dataKey="value"
                                        >
                                            {pieData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            formatter={(value: number | undefined) => `¥${(value || 0).toLocaleString()}`}
                                            contentStyle={{ backgroundColor: 'var(--color-bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', color: 'var(--color-text-primary)' }}
                                            itemStyle={{ color: 'var(--color-text-primary)' }}
                                        />
                                        <Legend
                                            layout="vertical"
                                            align="right"
                                            verticalAlign="middle"
                                            formatter={(value) => <span style={{ color: 'var(--color-text-primary)', fontSize: '0.85rem' }}>{value}</span>}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-secondary)', flexDirection: 'column', gap: '0.5rem' }}>
                                    <PieIcon size={48} style={{ opacity: 0.2 }} />
                                    <span>支出データがありません</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Bar Chart: Trend */}
                    <div className="card" style={{ minHeight: '380px' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--color-text-secondary)' }}>
                            {periodType === 'MONTH' ? '過去6ヶ月の推移' : '月別収支推移'}
                        </h3>
                        <div style={{ height: '300px', width: '100%' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }}
                                        dy={10}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }}
                                        tickFormatter={(val) => `¥${val / 10000}万`}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'var(--color-bg-secondary)', opacity: 0.4 }}
                                        contentStyle={{ backgroundColor: 'var(--color-bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}
                                        formatter={(value: number | undefined) => `¥${(value || 0).toLocaleString()}`}
                                        labelStyle={{ color: 'var(--color-text-primary)' }}
                                    />
                                    <Legend formatter={(value) => <span style={{ color: 'var(--color-text-primary)' }}>{value}</span>} />
                                    <Bar dataKey="income" name="収入" fill="var(--color-success)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                                    <Bar dataKey="expense" name="支出" fill="var(--color-danger)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                </motion.div>
            </AnimatePresence>
        </div>
    );
};
