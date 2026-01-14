import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Dashboard } from './components/Dashboard';
import { SettingsScreen } from './components/SettingsScreen';
import { InputScreen } from './components/InputScreen';
import { AccountDetail } from './components/AccountDetail';
import { CalendarScreen } from './components/CalendarScreen';
import { CategorySettingsScreen } from './components/CategorySettingsScreen';
import { CategoryFormScreen } from './components/CategoryFormScreen';
import { GraphScreen } from './components/GraphScreen';

export const AppRoutes = () => {
    const location = useLocation();

    return (
        <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
                <Route
                    path="/"
                    element={
                        <PageWrapper>
                            <Dashboard />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/input"
                    element={
                        <PageWrapper>
                            <InputScreen />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/settings"
                    element={
                        <PageWrapper>
                            <SettingsScreen />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/categories"
                    element={
                        <PageWrapper>
                            <CategorySettingsScreen />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/categories/new"
                    element={
                        <PageWrapper>
                            <CategoryFormScreen />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/categories/:id"
                    element={
                        <PageWrapper>
                            <CategoryFormScreen />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/accounts/:id"
                    element={
                        <PageWrapper>
                            <AccountDetail />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/calendar"
                    element={
                        <PageWrapper>
                            <CalendarScreen />
                        </PageWrapper>
                    }
                />
                <Route
                    path="/graph"
                    element={
                        <PageWrapper>
                            <GraphScreen />
                        </PageWrapper>
                    }
                />
            </Routes>
        </AnimatePresence>
    );
};

// バナー広告を非表示にするパス
const HIDE_BANNER_PATHS = [
    '/input',
    '/categories',
    '/categories/new',
];

const shouldHideBanner = (pathname: string): boolean => {
    if (HIDE_BANNER_PATHS.includes(pathname)) return true;
    if (pathname.startsWith('/categories/')) return true;
    return false;
};

const PageWrapper = ({ children }: { children: React.ReactNode }) => {
    const location = useLocation();
    const hideBanner = shouldHideBanner(location.pathname);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            style={{
                width: '100%',
                minHeight: '100vh',
                paddingTop: 'env(safe-area-inset-top)',
                // バナー非表示ページではバナー分のパディングを除外
                paddingBottom: hideBanner
                    ? 'calc(60px + env(safe-area-inset-bottom) + 20px)'
                    : 'calc(60px + env(safe-area-inset-bottom) + 70px)'
            }}
        >
            {children}
        </motion.div>
    );
};
