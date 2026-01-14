import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { excelService } from '../services/ExcelService';
import type { BudgetBookData, Transaction } from '../types';
import { Loader2, ChevronLeft, ChevronRight, ArrowLeft } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths } from 'date-fns';
import { ja } from 'date-fns/locale';
import { TransactionItem } from './TransactionItem';
import { BudgetUtils } from '../utils/budgetUtils';
import { motion, AnimatePresence, type PanInfo } from 'framer-motion';

export const CalendarScreen = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [data, setData] = useState<BudgetBookData | null>(null);
    const [loading, setLoading] = useState(true);
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [slideDirection, setSlideDirection] = useState<'left' | 'right' | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const fileData = await excelService.loadFile();
        if (fileData) {
            setData(fileData);
        }
        setLoading(false);
    };

    const handleDeleteTransaction = async (id: string) => {
        if (!data) return;
        const newData = BudgetUtils.deleteTransaction(data, id);
        setData(newData);
        await excelService.saveData(newData);
    };

    const handleEditTransaction = (transaction: Transaction) => {
        navigate('/input', { state: { editTransaction: transaction, from: location.pathname } });
    };

    const nextMonth = () => {
        setSlideDirection('left');
        setCurrentMonth(addMonths(currentMonth, 1));
    };
    const prevMonth = () => {
        setSlideDirection('right');
        setCurrentMonth(subMonths(currentMonth, 1));
    };

    // Swipe Logic using framer-motion
    const handleSwipe = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        const swipeThreshold = 50;
        const velocityThreshold = 300;

        if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
            nextMonth();
        } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
            prevMonth();
        }
    };


    const onDateClick = (day: Date) => {
        setSelectedDate(day);
    };

    if (loading) {
        return (
            <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
                <Loader2 className="animate-spin" />
            </div>
        );
    }

    if (!data) return <div className="container">データがありません</div>;

    // Calendar Grid Generation
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 }); // Sunday start
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });

    const weekDays = ['日', '月', '火', '水', '木', '金', '土'];

    // Collect daily data for indicators
    const dailyStats: Record<string, { hasIncome: boolean, hasExpense: boolean, balance: number }> = {};
    data.transactions.forEach(t => {
        const d = t.date; // YYYY-MM-DD
        if (!dailyStats[d]) dailyStats[d] = { hasIncome: false, hasExpense: false, balance: 0 };
        if (t.type === 'INCOME') {
            dailyStats[d].hasIncome = true;
            dailyStats[d].balance += t.amount;
        } else if (t.type === 'EXPENSE') {
            dailyStats[d].hasExpense = true;
            dailyStats[d].balance -= t.amount;
        }
        // TRANSFER doesn't affect net balance usually, but maybe show indicator?
        // Let's treat TRANSFER as expense for visual simplicity if fromAccount, but complex.
        // For simplicity, just Income/Expense indicators.
    });

    const calendarGrid = eachDayOfInterval({ start: startDate, end: endDate });

    // Selected Date Transactions
    const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
    const selectedTransactions = data.transactions.filter(t => t.date === selectedDateStr);

    // Calculate daily total for selected date
    const dailyIncome = selectedTransactions.filter(t => t.type === 'INCOME').reduce((sum, t) => sum + t.amount, 0);
    const dailyExpense = selectedTransactions.filter(t => t.type === 'EXPENSE').reduce((sum, t) => sum + t.amount, 0);


    return (
        <div
            className="container"
            style={{ paddingBottom: '20px', height: '100vh', display: 'flex', flexDirection: 'column' }}
        >
            {/* Header */}
            <header style={{
                padding: '1rem 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
            }}>
                <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', padding: '0.5rem', cursor: 'pointer' }}>
                    <ArrowLeft size={24} color="var(--color-text-primary)" />
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <button onClick={prevMonth} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><ChevronLeft /></button>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{format(currentMonth, 'yyyy年 M月', { locale: ja })}</h2>
                    <button onClick={nextMonth} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><ChevronRight /></button>
                </div>
                <div style={{ width: '40px' }}></div> {/* Spacer */}
            </header>

            {/* Calendar View (Upper 2/3 approx) */}
            <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
                <motion.div
                    key={currentMonth.toISOString()}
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
                    style={{ flex: '0 0 auto', marginBottom: '1rem', touchAction: 'pan-y' }}
                >

                    {/* Weekday Headers */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', marginBottom: '0.5rem' }}>
                        {weekDays.map((d, i) => (
                            <div key={i} style={{
                                fontSize: '0.8rem',
                                fontWeight: 'bold',
                                color: i === 0 ? 'var(--color-danger)' : i === 6 ? 'var(--color-accent)' : 'var(--color-text-secondary)'
                            }}>
                                {d}
                            </div>
                        ))}
                    </div>

                    {/* Calendar Days */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
                        {calendarGrid.map((dayItem, i) => {
                            const dateKey = format(dayItem, 'yyyy-MM-dd');
                            const stat = dailyStats[dateKey];
                            const isSelected = isSameDay(dayItem, selectedDate);
                            const isCurrentMonth = isSameMonth(dayItem, monthStart);
                            const isToday = isSameDay(dayItem, new Date());

                            return (
                                <div
                                    key={i}
                                    onClick={() => onDateClick(dayItem)}
                                    style={{
                                        height: '50px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'start',
                                        paddingTop: '4px',
                                        borderRadius: '8px',
                                        cursor: 'pointer',
                                        backgroundColor: isSelected ? 'var(--color-accent)' : 'transparent',
                                        color: isSelected ? '#fff' : isCurrentMonth ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                                        opacity: isCurrentMonth ? 1 : 0.3,
                                        border: isToday && !isSelected ? '1px solid var(--color-accent)' : 'none'
                                    }}
                                >
                                    <span style={{ fontSize: '0.9rem', fontWeight: isToday ? 'bold' : 'normal' }}>
                                        {format(dayItem, 'd')}
                                    </span>
                                    {/* Dots Indicators */}
                                    <div style={{ display: 'flex', gap: '2px', marginTop: '2px' }}>
                                        {stat?.hasIncome && (
                                            <div style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: isSelected ? '#fff' : 'var(--color-success)' }} />
                                        )}
                                        {stat?.hasExpense && (
                                            <div style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: isSelected ? '#fff' : 'var(--color-danger)' }} />
                                        )}
                                    </div>
                                    {/* Net Balance (Optional, maybe too cluttered for small screens) */}
                                    {/* {stat && stat.balance !== 0 && (
                                    <span style={{ fontSize: '0.6rem', marginTop: 'auto', marginBottom: '2px' }}>
                                        {stat.balance > 0 ? '+' : ''}{stat.balance.toLocaleString()}
                                    </span>
                                )} */}
                                </div>
                            );
                        })}
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* List View (Lower 1/3 filled) */}
            <div style={{
                flex: 1,
                backgroundColor: 'var(--color-bg-secondary)',
                borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
                padding: '1rem',
                overflowY: 'auto'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 'bold' }}>
                        {format(selectedDate, 'M月d日 (E)', { locale: ja })}
                    </h3>
                    <div style={{ fontSize: '0.9rem' }}>
                        <span style={{ color: 'var(--color-success)', marginRight: '0.5rem' }}>+{dailyIncome.toLocaleString()}</span>
                        <span style={{ color: 'var(--color-danger)' }}>-{dailyExpense.toLocaleString()}</span>
                    </div>
                </div>

                {selectedTransactions.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', marginTop: '2rem' }}>
                        取引はありません
                    </div>
                ) : (
                    <div className="card" style={{ padding: 0 }}>
                        {selectedTransactions.map((t, index) => (
                            <TransactionItem
                                key={t.id}
                                transaction={t}
                                onDelete={handleDeleteTransaction}
                                onEdit={handleEditTransaction}
                                isLast={index === selectedTransactions.length - 1}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
