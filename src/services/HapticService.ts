import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/**
 * ハプティックフィードバック（触覚フィードバック）サービス
 * iOS/Androidでボタンタップ、スワイプ、成功/失敗時の振動を提供
 */
export const HapticService = {
    /**
     * 軽いタップフィードバック（ボタンタップ時など）
     */
    async lightTap(): Promise<void> {
        try {
            await Haptics.impact({ style: ImpactStyle.Light });
        } catch {
            // Web環境では無視
        }
    },

    /**
     * 中程度のタップフィードバック（選択時など）
     */
    async mediumTap(): Promise<void> {
        try {
            await Haptics.impact({ style: ImpactStyle.Medium });
        } catch {
            // Web環境では無視
        }
    },

    /**
     * 強いタップフィードバック（重要なアクション時）
     */
    async heavyTap(): Promise<void> {
        try {
            await Haptics.impact({ style: ImpactStyle.Heavy });
        } catch {
            // Web環境では無視
        }
    },

    /**
     * 成功時のフィードバック（保存成功など）
     */
    async success(): Promise<void> {
        try {
            await Haptics.notification({ type: NotificationType.Success });
        } catch {
            // Web環境では無視
        }
    },

    /**
     * 警告時のフィードバック
     */
    async warning(): Promise<void> {
        try {
            await Haptics.notification({ type: NotificationType.Warning });
        } catch {
            // Web環境では無視
        }
    },

    /**
     * エラー時のフィードバック
     */
    async error(): Promise<void> {
        try {
            await Haptics.notification({ type: NotificationType.Error });
        } catch {
            // Web環境では無視
        }
    },

    /**
     * 選択変更時のフィードバック（セグメントスイッチなど）
     */
    async selectionChanged(): Promise<void> {
        try {
            await Haptics.selectionChanged();
        } catch {
            // Web環境では無視
        }
    }
};
