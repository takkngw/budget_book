import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence, type PanInfo, useAnimation } from 'framer-motion';
import { HapticService } from '../services/HapticService';
import { AdMobService } from '../services/AdMobService';
import { shouldHideBanner } from './AdBanner';

interface BottomSheetProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    title?: string;
}

export const BottomSheet = ({ isOpen, onClose, children, title }: BottomSheetProps) => {
    const contentRef = useRef<HTMLDivElement>(null);
    const controls = useAnimation();
    const location = useLocation();

    useEffect(() => {
        if (isOpen) {
            HapticService.lightTap();
            document.body.style.overflow = 'hidden';
            controls.start({ y: 0 });
            // ボトムシートが開いている間はバナーを非表示（hide）
            AdMobService.hideBanner();
        } else {
            document.body.style.overflow = '';
            // ボトムシートが閉じたら、現在のパスがバナー表示対象なら再開（resume）
            if (!shouldHideBanner(location.pathname)) {
                // アニメーション完了後に確実に再開
                setTimeout(() => {
                    AdMobService.resumeBanner();
                }, 400);
            }
        }

        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen, controls, location.pathname]);

    const handleDragEnd = async (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        const shouldClose = info.velocity.y > 300 || info.offset.y > 100;

        if (shouldClose) {
            HapticService.lightTap();
            await controls.start({ y: '100%', transition: { duration: 0.2 } });
            onClose();
        } else {
            controls.start({ y: 0, transition: { type: 'spring', damping: 25, stiffness: 400 } });
        }
    };

    const handleOverlayClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            HapticService.lightTap();
            onClose();
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Overlay */}
                    <motion.div
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(0, 0, 0, 0.5)',
                            zIndex: 1999,
                        }}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={handleOverlayClick}
                    />

                    {/* Sheet */}
                    <motion.div
                        drag="y"
                        dragConstraints={{ top: 0, bottom: 0 }}
                        dragElastic={{ top: 0, bottom: 0.5 }}
                        onDragEnd={handleDragEnd}
                        animate={controls}
                        style={{
                            position: 'fixed',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            backgroundColor: 'var(--color-bg-card)',
                            borderRadius: '16px 16px 0 0',
                            zIndex: 2000,
                            maxHeight: '85vh',
                            display: 'flex',
                            flexDirection: 'column',
                            boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.15)',
                            touchAction: 'none',
                        }}
                        initial={{ y: '100%' }}
                        exit={{ y: '100%' }}
                        transition={{
                            type: 'spring',
                            damping: 25,
                            stiffness: 400,
                            mass: 0.5
                        }}
                    >
                        {/* Handle */}
                        <div
                            style={{
                                padding: '12px 0 8px',
                                cursor: 'grab',
                                flexShrink: 0,
                            }}
                        >
                            <div
                                style={{
                                    width: '36px',
                                    height: '5px',
                                    backgroundColor: 'var(--color-border)',
                                    borderRadius: '3px',
                                    margin: '0 auto',
                                }}
                            />
                        </div>

                        {/* Title */}
                        {title && (
                            <div style={{
                                padding: '0 1.5rem 1rem',
                                fontSize: '1.1rem',
                                fontWeight: '600',
                                textAlign: 'center',
                                flexShrink: 0,
                            }}>
                                {title}
                            </div>
                        )}

                        {/* Content - 通常のスクロールが可能 */}
                        <div
                            ref={contentRef}
                            style={{
                                padding: '0 1.5rem',
                                paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))',
                                overflowY: 'auto',
                                flex: 1,
                                WebkitOverflowScrolling: 'touch',
                            }}
                            onPointerDownCapture={(e) => {
                                // コンテンツ内でのスクロールがある場合はドラッグを無効化
                                const target = e.target as HTMLElement;
                                if (target.closest('[data-no-drag]') || contentRef.current?.scrollTop && contentRef.current.scrollTop > 0) {
                                    e.stopPropagation();
                                }
                            }}
                        >
                            {children}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
