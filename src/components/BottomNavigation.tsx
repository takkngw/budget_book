import { Link, useLocation } from 'react-router-dom';
import { Home, PlusCircle, Settings, Calendar, BarChart3 } from 'lucide-react';

export const BottomNavigation = () => {
    const location = useLocation();

    const isActive = (path: string) => location.pathname === path;

    const navItems = [
        { path: '/', icon: Home, label: 'ホーム' },
        { path: '/calendar', icon: Calendar, label: 'カレンダー' },
        { path: '/input', icon: PlusCircle, label: '入力', primary: true },
        { path: '/graph', icon: BarChart3, label: '分析' },
        { path: '/settings', icon: Settings, label: '設定' },
    ];

    return (
        <nav style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'var(--color-bg-card)',
            borderTop: '1px solid var(--color-border)',
            paddingBottom: 'env(safe-area-inset-bottom, 20px)',
            height: 'calc(60px + env(safe-area-inset-bottom, 20px))',
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'center',
            zIndex: 1000,
            boxShadow: '0 -1px 3px rgba(0,0,0,0.05)'
        }}>
            {navItems.map((item) => {
                const active = isActive(item.path);
                const color = active ? 'var(--color-accent)' : 'var(--color-text-secondary)';

                return (
                    <Link
                        to={item.path}
                        state={item.path === '/input' ? { from: location.pathname } : undefined}
                        key={item.path}
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textDecoration: 'none',
                            color: color,
                            width: '60px',
                            transition: 'transform 0.1s ease',
                            transform: active ? 'scale(1.1)' : 'scale(1.0)'
                        }}
                    >
                        <item.icon
                            size={item.primary ? 32 : 24}
                            strokeWidth={item.primary ? 2.5 : 2}
                            color={item.primary && !active ? 'var(--color-accent)' : color}
                        />
                        <span style={{ fontSize: '0.7rem', marginTop: '4px', fontWeight: active ? 600 : 400 }}>
                            {item.label}
                        </span>
                    </Link>
                );
            })}
        </nav>
    );
};
