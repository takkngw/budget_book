import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AdMobService } from '../services/AdMobService';

// バナー広告を非表示にするパス
export const HIDE_BANNER_PATHS = [
    '/input',           // 入力画面
    '/categories',      // カテゴリ設定画面
    '/categories/new',  // カテゴリ新規作成画面
    '/settings',        // 設定画面
];

// パスが非表示対象かチェック（動的パスも考慮）
export const shouldHideBanner = (pathname: string): boolean => {
    // 完全一致
    if (HIDE_BANNER_PATHS.includes(pathname)) {
        return true;
    }
    // /categories/:id のような動的パス
    if (pathname.startsWith('/categories/')) {
        return true;
    }
    return false;
};

/**
 * AdBanner コンポーネント
 *
 * AdMob SDKのネイティブバナーを表示するためのコンポーネント。
 * 特定の画面（入力画面、カテゴリ設定画面など）ではバナーを非表示にする。
 */
export const AdBanner = () => {
    const location = useLocation();
    const hideBanner = shouldHideBanner(location.pathname);

    useEffect(() => {
        if (hideBanner) {
            // 非表示対象のパスではバナーを隠す
            AdMobService.hideBanner();
        } else {
            // それ以外ではバナーを表示
            AdMobService.showBanner();
        }
    }, [hideBanner]);

    // 非表示対象のパスではスペーサーも表示しない
    if (hideBanner) {
        return null;
    }

    // ネイティブバナー用のスペーサー
    return (
        <div
            id="ad-banner-spacer"
            style={{
                width: '100%',
                height: '50px',
                position: 'fixed',
                bottom: 'calc(60px + env(safe-area-inset-bottom, 20px))',
                left: 0,
                right: 0,
                zIndex: 999,
                pointerEvents: 'none',
                backgroundColor: 'transparent',
            }}
        />
    );
};
