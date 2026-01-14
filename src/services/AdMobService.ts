import { AdMob, BannerAdSize, BannerAdPosition, RewardAdPluginEvents } from '@capacitor-community/admob';
import type { BannerAdOptions, RewardAdOptions, AdMobRewardItem } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

// ロック解除時刻を保存するキー
const GRAPH_UNLOCK_KEY = 'graphUnlockUntil';

/**
 * AdMob サービス
 * バナー広告、インターステイシャル広告、リワード広告の管理
 */
export class AdMobService {
    // テスト用広告ユニットID
    private static readonly TEST_BANNER_ID_IOS = 'ca-app-pub-3940256099942544/2934735716';
    private static readonly TEST_BANNER_ID_ANDROID = 'ca-app-pub-3940256099942544/6300978111';
    private static readonly TEST_INTERSTITIAL_ID_IOS = 'ca-app-pub-3940256099942544/4411468910';
    private static readonly TEST_INTERSTITIAL_ID_ANDROID = 'ca-app-pub-3940256099942544/1033173712';
    private static readonly TEST_REWARD_ID_IOS = 'ca-app-pub-3940256099942544/1712485313';
    private static readonly TEST_REWARD_ID_ANDROID = 'ca-app-pub-3940256099942544/5224354917';

    // 本番用ID（AdMobコンソールで取得後に設定）
    private static readonly PROD_BANNER_ID_IOS = '';
    private static readonly PROD_BANNER_ID_ANDROID = '';
    private static readonly PROD_INTERSTITIAL_ID_IOS = '';
    private static readonly PROD_INTERSTITIAL_ID_ANDROID = '';
    private static readonly PROD_REWARD_ID_IOS = '';
    private static readonly PROD_REWARD_ID_ANDROID = '';

    private static isInitialized = false;
    private static isBannerShowing = false;
    private static initPromise: Promise<void> | null = null;

    // インターステイシャル広告のカウンタ
    private static saveCount = 0;

    /**
     * AdMobを初期化
     */
    static async initialize(): Promise<void> {
        if (this.isInitialized) return;
        if (this.initPromise) return this.initPromise;

        if (!Capacitor.isNativePlatform()) {
            console.log('AdMob: Not a native platform, skipping initialization');
            return;
        }

        this.initPromise = this._doInitialize();
        return this.initPromise;
    }

    private static async _doInitialize(): Promise<void> {
        try {
            console.log('AdMob: Starting initialization...');
            await AdMob.initialize({
                testingDevices: [],
                initializeForTesting: true,
            });
            this.isInitialized = true;
            console.log('AdMob: Initialized successfully');
        } catch (error) {
            console.error('AdMob: Failed to initialize:', error);
            this.initPromise = null;
        }
    }

    // ============ プラットフォーム判定ヘルパー ============
    private static isIOS(): boolean {
        return Capacitor.getPlatform() === 'ios';
    }

    private static getBannerAdId(): string {
        return this.isIOS()
            ? (this.PROD_BANNER_ID_IOS || this.TEST_BANNER_ID_IOS)
            : (this.PROD_BANNER_ID_ANDROID || this.TEST_BANNER_ID_ANDROID);
    }

    private static getInterstitialAdId(): string {
        return this.isIOS()
            ? (this.PROD_INTERSTITIAL_ID_IOS || this.TEST_INTERSTITIAL_ID_IOS)
            : (this.PROD_INTERSTITIAL_ID_ANDROID || this.TEST_INTERSTITIAL_ID_ANDROID);
    }

    private static getRewardAdId(): string {
        return this.isIOS()
            ? (this.PROD_REWARD_ID_IOS || this.TEST_REWARD_ID_IOS)
            : (this.PROD_REWARD_ID_ANDROID || this.TEST_REWARD_ID_ANDROID);
    }

    // ============ バナー広告 ============
    static async showBanner(): Promise<void> {
        if (!Capacitor.isNativePlatform()) return;
        await this.initialize();
        if (!this.isInitialized) return;

        // 既に表示中なら何もしない
        if (this.isBannerShowing) return;

        try {
            const options: BannerAdOptions = {
                adId: this.getBannerAdId(),
                adSize: BannerAdSize.BANNER,
                position: BannerAdPosition.BOTTOM_CENTER,
                margin: 80,
            };

            await AdMob.showBanner(options);
            this.isBannerShowing = true;
            console.log('AdMob: Banner shown successfully');
        } catch (error) {
            console.error('AdMob: Failed to show banner:', error);
        }
    }

    /**
     * バナーを再表示する（hideBannerからの復帰用）
     * ネイティブのresumeBannerは信頼性が低いため（表示されないことがある）、
     * ページ遷移時と同様にshowBannerを使って確実に表示させる。
     */
    static async resumeBanner(): Promise<void> {
        if (!Capacitor.isNativePlatform()) return;

        // hideBannerでfalseになっているはずだが、念のため状態を確認して再表示
        // showBanner内部でisBannerShowingチェックがあるため、単に呼び出すだけで良い
        await this.showBanner();
    }

    static async hideBanner(): Promise<void> {
        if (!this.isBannerShowing) return;

        try {
            // プラグイン標準のhideBannerを使用して一時的に隠す
            await AdMob.hideBanner();
            this.isBannerShowing = false;
            console.log('AdMob: Banner hidden successfully');
        } catch (error) {
            console.error('AdMob: Failed to hide banner:', error);
            // hideに失敗した場合は、規約遵守のため削除する
            await this.removeBanner();
        }
    }

    static async removeBanner(): Promise<void> {
        if (!this.isBannerShowing) return;

        try {
            await AdMob.removeBanner();
            this.isBannerShowing = false;
        } catch (error) {
            console.error('AdMob: Failed to remove banner:', error);
        }
    }

    // ============ インターステイシャル広告 ============
    /**
     * 取引保存時に呼び出し、3回に1回インターステイシャル広告を表示
     */
    static async showInterstitialOnSave(): Promise<void> {
        if (!Capacitor.isNativePlatform()) return;

        this.saveCount++;
        console.log(`AdMob: Save count = ${this.saveCount}`);

        // 3回に1回表示
        if (this.saveCount % 3 !== 0) {
            return;
        }

        await this.showInterstitial();
    }

    /**
     * インターステイシャル広告をプリロードして表示
     */
    static async showInterstitial(): Promise<void> {
        if (!Capacitor.isNativePlatform()) return;
        await this.initialize();
        if (!this.isInitialized) return;

        try {
            console.log('AdMob: Preparing interstitial...');

            // プリロード
            await AdMob.prepareInterstitial({
                adId: this.getInterstitialAdId(),
            });

            console.log('AdMob: Interstitial prepared, showing...');

            // 表示
            await AdMob.showInterstitial();
            console.log('AdMob: Interstitial shown');
        } catch (error) {
            console.error('AdMob: Failed to show interstitial:', error);
        }
    }

    // ============ リワード広告 ============
    /**
     * リワード広告を表示し、報酬獲得時にコールバックを実行
     * @returns 報酬を獲得した場合true
     */
    static async showRewardAd(): Promise<boolean> {
        if (!Capacitor.isNativePlatform()) {
            // 開発用: ネイティブでない場合は即時報酬付与
            console.log('AdMob: Not native, granting reward for testing');
            this.grantGraphUnlock();
            return true;
        }

        await this.initialize();
        if (!this.isInitialized) return false;

        return new Promise<boolean>((resolve) => {
            let rewarded = false;

            // 報酬獲得イベントをリスン
            const rewardListener = AdMob.addListener(
                RewardAdPluginEvents.Rewarded,
                (reward: AdMobRewardItem) => {
                    console.log('AdMob: Reward earned!', reward);
                    rewarded = true;
                    this.grantGraphUnlock();
                }
            );

            // 広告終了イベントをリスン
            const dismissListener = AdMob.addListener(
                RewardAdPluginEvents.Dismissed,
                () => {
                    console.log('AdMob: Reward ad dismissed');
                    // リスナーを解除
                    rewardListener.then(l => l.remove());
                    dismissListener.then(l => l.remove());
                    resolve(rewarded);
                }
            );

            // プリロードして表示
            this.prepareAndShowRewardAd().catch((error) => {
                console.error('AdMob: Reward ad error:', error);
                rewardListener.then(l => l.remove());
                dismissListener.then(l => l.remove());
                resolve(false);
            });
        });
    }

    private static async prepareAndShowRewardAd(): Promise<void> {
        console.log('AdMob: Preparing reward ad...');

        const options: RewardAdOptions = {
            adId: this.getRewardAdId(),
        };

        await AdMob.prepareRewardVideoAd(options);
        console.log('AdMob: Reward ad prepared, showing...');
        await AdMob.showRewardVideoAd();
    }

    // ============ 分析ページのロック解除管理 ============
    /**
     * 分析ページを1時間ロック解除
     */
    static grantGraphUnlock(): void {
        const unlockUntil = Date.now() + 60 * 60 * 1000; // 1時間後
        localStorage.setItem(GRAPH_UNLOCK_KEY, unlockUntil.toString());
        console.log('AdMob: Graph unlocked until', new Date(unlockUntil).toLocaleTimeString());
    }

    /**
     * 分析ページがロック解除されているかチェック
     */
    static isGraphUnlocked(): boolean {
        const unlockUntilStr = localStorage.getItem(GRAPH_UNLOCK_KEY);
        if (!unlockUntilStr) return false;

        const unlockUntil = parseInt(unlockUntilStr, 10);
        const isUnlocked = Date.now() < unlockUntil;

        if (!isUnlocked) {
            // 期限切れの場合はクリア
            localStorage.removeItem(GRAPH_UNLOCK_KEY);
        }

        return isUnlocked;
    }

    /**
     * ロック解除の残り時間（分）を取得
     */
    static getGraphUnlockRemainingMinutes(): number {
        const unlockUntilStr = localStorage.getItem(GRAPH_UNLOCK_KEY);
        if (!unlockUntilStr) return 0;

        const unlockUntil = parseInt(unlockUntilStr, 10);
        const remaining = Math.max(0, unlockUntil - Date.now());
        return Math.ceil(remaining / 60000);
    }
}
