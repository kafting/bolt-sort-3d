import { MONETIZATION_CONFIG, getProductById } from './monetization-config.js';

/**
 * Unified Multi-Platform SDK Manager:
 * - App Store / Capacitor (YandexAds / StoreKit / RevenueCat / Haptics)
 * - Yandex Games (ysdk Ads + Payments + LoadingAPI + GameplayAPI)
 * - Blogger / Web (Google AdSense H5 Games Ads + Preview Simulator fallback)
 */
export class PlatformManager {
  constructor({ onAdStart, onAdEnd, onSimRewarded, onSimInterstitial, onSimPurchase } = {}) {
    this.onAdStart = onAdStart || (() => {});
    this.onAdEnd = onAdEnd || (() => {});
    this.onSimRewarded = onSimRewarded || (async () => true);
    this.onSimInterstitial = onSimInterstitial || (async () => {});
    this.onSimPurchase = onSimPurchase || (async () => true);

    this.mode = 'web'; // 'capacitor' | 'yandex' | 'adsense' | 'web'
    this.ysdk = null;
    this.yandexPayments = null;
    this.yandexAds = null;
    this.storeKit = null;
    this.haptics = null;
    this.livePrices = {};
    this.removeAds = false;
    this.initialized = false;
  }

  getLivePrice(productId) {
    return this.livePrices[productId] || null;
  }

  setRemoveAds(flag) {
    this.removeAds = Boolean(flag);
  }

  _isYandexHost() {
    const h = window.location.hostname || '';
    return Boolean(window.YaGames) || /yandex|yastatic|games\.s3/i.test(h);
  }

  _isCapacitorNative() {
    return Boolean(window.Capacitor?.isNativePlatform?.());
  }

  _hasLiveAdSense() {
    const pub = MONETIZATION_CONFIG.adsense.publisherId;
    return (
      MONETIZATION_CONFIG.adsense.enabled &&
      typeof window.adBreak === 'function' &&
      pub &&
      !pub.includes('XXXX')
    );
  }

  async init() {
    if (this.initialized) return this.mode;
    this.initialized = true;

    if (this._isCapacitorNative()) {
      this.mode = 'capacitor';
      await this._initCapacitor();
      return this.mode;
    }

    if (this._isYandexHost()) {
      this.mode = 'yandex';
      await this._initYandex();
      return this.mode;
    }

    if (this._hasLiveAdSense()) {
      this.mode = 'adsense';
      this._initAdSense();
      return this.mode;
    }

    this.mode = 'web';
    return this.mode;
  }

  async _initCapacitor() {
    const plugins = window.Capacitor?.Plugins || {};
    this.yandexAds = plugins.YandexAds || null;
    this.storeKit = plugins.StoreKitIAP || null;
    this.haptics = plugins.Haptics || null;

    if (this.yandexAds?.initialize) {
      try {
        await this.yandexAds.initialize();
      } catch {
        // Ignore init error
      }
    }

    if (this.storeKit?.getProducts) {
      try {
        const ids = MONETIZATION_CONFIG.iapProducts.map((p) => p.id);
        const res = await this.storeKit.getProducts({ productIds: ids });
        if (Array.isArray(res?.products)) {
          for (const item of res.products) {
            if (item?.id && item?.displayPrice) {
              this.livePrices[item.id] = item.displayPrice;
            }
          }
        }
      } catch {
        // Ignore store price lookup errors offline
      }
    }
  }

  _loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  async _initYandex() {
    try {
      if (!window.YaGames && MONETIZATION_CONFIG.yandex.autoLoadSdk) {
        await this._loadScript(MONETIZATION_CONFIG.yandex.sdkUrl);
      }
      if (window.YaGames?.init) {
        this.ysdk = await window.YaGames.init();
        this.ysdk.features?.LoadingAPI?.ready?.();
        try {
          this.yandexPayments = await this.ysdk.getPayments({ signed: true });
        } catch {
          this.yandexPayments = null;
        }
      }
    } catch {
      this.mode = 'web';
    }
  }

  _initAdSense() {
    try {
      window.adConfig?.({
        preloadAdBreaks: 'on',
        sound: 'on',
        onReady: () => {},
      });
    } catch {
      // Ignore
    }
  }

  getPlatformBadge() {
    if (this.mode === 'capacitor') return 'APP STORE';
    if (this.mode === 'yandex') return 'YANDEX GAMES';
    if (this.mode === 'adsense') return 'BLOGGER • ADS';
    return 'TEST • ADS & IAP';
  }

  getYandexLang() {
    return this.ysdk?.environment?.i18n?.lang || null;
  }

  gameplayStart() {
    try {
      this.ysdk?.features?.GameplayAPI?.start?.();
    } catch {
      // Ignore
    }
  }

  gameplayStop() {
    try {
      this.ysdk?.features?.GameplayAPI?.stop?.();
    } catch {
      // Ignore
    }
  }

  async haptic(style = 'light') {
    if (!this.haptics) return;
    try {
      if (style === 'heavy') {
        await this.haptics.impact({ style: 'HEAVY' });
      } else if (style === 'medium') {
        await this.haptics.impact({ style: 'MEDIUM' });
      } else {
        await this.haptics.impact({ style: 'LIGHT' });
      }
    } catch {
      // Ignore
    }
  }

  async showRewardedAd(placement = 'reward', { title = 'Ödüllü Reklam' } = {}) {
    this.gameplayStop();
    this.onAdStart();

    try {
      if (this.mode === 'yandex' && this.ysdk?.adv?.showRewardedVideo) {
        return await new Promise((resolve) => {
          let rewarded = false;
          this.ysdk.adv.showRewardedVideo({
            callbacks: {
              onRewarded: () => {
                rewarded = true;
              },
              onClose: () => resolve(rewarded),
              onError: () => resolve(false),
            },
          });
        });
      }

      if (this.mode === 'capacitor' && this.yandexAds?.showRewarded && MONETIZATION_CONFIG.yandexMobileAds.rewardedIos) {
        const res = await this.yandexAds.showRewarded({
          adUnitId: MONETIZATION_CONFIG.yandexMobileAds.rewardedIos,
        });
        return Boolean(res?.rewarded);
      }

      if (this.mode === 'adsense' && typeof window.adBreak === 'function') {
        return await new Promise((resolve) => {
          let earned = false;
          window.adBreak({
            type: 'reward',
            name: placement,
            beforeReward: (showAdFn) => showAdFn(),
            adDismissed: () => resolve(earned),
            adViewed: () => {
              earned = true;
            },
            adBreakDone: () => resolve(earned),
          });
        });
      }

      return await this.onSimRewarded({ placement, title });
    } catch {
      return false;
    } finally {
      this.onAdEnd();
      this.gameplayStart();
    }
  }

  async showInterstitialAd(placement = 'next_level') {
    if (this.removeAds) return false;
    this.gameplayStop();
    this.onAdStart();

    try {
      if (this.mode === 'yandex' && this.ysdk?.adv?.showFullscreenAdv) {
        return await new Promise((resolve) => {
          this.ysdk.adv.showFullscreenAdv({
            callbacks: {
              onClose: () => resolve(true),
              onError: () => resolve(false),
            },
          });
        });
      }

      if (this.mode === 'capacitor' && this.yandexAds?.showInterstitial && MONETIZATION_CONFIG.yandexMobileAds.interstitialIos) {
        const res = await this.yandexAds.showInterstitial({
          adUnitId: MONETIZATION_CONFIG.yandexMobileAds.interstitialIos,
        });
        return Boolean(res?.shown);
      }

      if (this.mode === 'adsense' && typeof window.adBreak === 'function') {
        return await new Promise((resolve) => {
          window.adBreak({
            type: 'next',
            name: placement,
            adBreakDone: () => resolve(true),
          });
        });
      }

      await this.onSimInterstitial({ placement });
      return true;
    } catch {
      return false;
    } finally {
      this.onAdEnd();
      this.gameplayStart();
    }
  }

  async purchaseProduct(productId) {
    const product = getProductById(productId);
    if (!product) return { ok: false, error: 'Ürün bulunamadı' };

    try {
      if (this.mode === 'yandex' && this.yandexPayments?.purchase) {
        const purchase = await this.yandexPayments.purchase({ id: product.yandexId });
        if (purchase && !product.removeAds && this.yandexPayments.consumePurchase) {
          await this.yandexPayments.consumePurchase(purchase.purchaseToken);
        }
        return { ok: true, product };
      }

      if (this.mode === 'capacitor') {
        if (this.storeKit?.purchase) {
          const res = await this.storeKit.purchase({ productId: product.id });
          if (res?.ok) return { ok: true, product, transactionId: res.transactionId };
          if (res?.cancelled) return { ok: false, cancelled: true };
          return { ok: false, error: res?.error || 'Purchase unavailable' };
        }
        const purchases = window.Capacitor?.Plugins?.Purchases;
        if (purchases?.purchaseProduct) {
          await purchases.purchaseProduct({ productIdentifier: product.id });
          return { ok: true, product };
        }
        if (window.CdvPurchase?.store?.order) {
          await window.CdvPurchase.store.order(product.id);
          return { ok: true, product };
        }
        return { ok: false, error: 'StoreKit plugin unavailable' };
      }

      const confirmed = await this.onSimPurchase(product);
      return confirmed ? { ok: true, product } : { ok: false, cancelled: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'Satın alma iptal edildi' };
    }
  }

  async restorePurchases() {
    try {
      if (this.mode === 'yandex' && this.yandexPayments?.getPurchases) {
        const list = await this.yandexPayments.getPurchases();
        const hasRemoveAds = list.some((p) => p.productID === 'remove_ads');
        return { ok: true, removeAds: hasRemoveAds };
      }
      if (this.mode === 'capacitor') {
        if (this.storeKit?.restore) {
          const res = await this.storeKit.restore();
          const ids = Array.isArray(res?.activeProductIds) ? res.activeProductIds : [];
          return { ok: Boolean(res?.ok), removeAds: ids.includes('com.boltsort3d.remove_ads'), activeProductIds: ids };
        }
        const purchases = window.Capacitor?.Plugins?.Purchases;
        if (purchases?.restorePurchases) {
          const info = await purchases.restorePurchases();
          const active = JSON.stringify(info || {}).includes('remove_ads');
          return { ok: true, removeAds: active };
        }
      }
      return { ok: true, removeAds: this.removeAds, simulated: true };
    } catch {
      return { ok: false };
    }
  }
}
