/**
 * Bolt Sort 3D — Central Monetization, IAP and Multi-Platform Config
 */
export const MONETIZATION_CONFIG = {
  appName: 'Bolt Sort 3D',
  appId: 'com.boltsort3d.game',
  version: '1.0.0',

  platforms: {
    appStore: true,
    yandex: true,
    blogger: true,
  },

  // Yandex Mobile Ads SDK (App Store / iOS — REAL live Ad Unit IDs!)
  yandexMobileAds: {
    appId: '20769454',
    rewardedIos: 'R-M-20769454-1',
    interstitialIos: 'R-M-20769454-2',
  },

  admob: {
    testMode: false,
    bannerIos: '',
    interstitialIos: '',
    rewardedIos: '',
    bannerAndroid: '',
    interstitialAndroid: '',
    rewardedAndroid: '',
  },

  adsense: {
    enabled: true,
    publisherId: 'ca-pub-XXXXXXXXXXXXXXXX',
    adFrequencyHint: '30s',
    testMode: false,
  },

  yandex: {
    autoLoadSdk: true,
    sdkUrl: 'https://yandex.ru/games/sdk/v2',
  },

  interstitialEveryNLevels: 2,

  iapProducts: [
    {
      id: 'com.boltsort3d.gems_150',
      yandexId: 'gems_150',
      title: '150 Elmas',
      subtitle: 'Başlangıç Paketi',
      gems: 150,
      removeAds: false,
      priceDisplay: '₺29,99',
      badge: '',
      icon: '💎',
    },
    {
      id: 'com.boltsort3d.gems_500',
      yandexId: 'gems_500',
      title: '500 Elmas',
      subtitle: 'En Çok Tercih Edilen',
      gems: 500,
      removeAds: false,
      priceDisplay: '₺79,99',
      badge: 'POPÜLER',
      icon: '💰',
    },
    {
      id: 'com.boltsort3d.gems_1500',
      yandexId: 'gems_1500',
      title: '1.500 Elmas',
      subtitle: 'Süper Hazine Sandığı',
      gems: 1500,
      removeAds: false,
      priceDisplay: '₺189,99',
      badge: 'EN İYİ DEĞER',
      icon: '👑',
    },
    {
      id: 'com.boltsort3d.remove_ads',
      yandexId: 'remove_ads',
      title: 'Reklamları Kaldır',
      subtitle: 'Geçiş reklamsız + 250 💎 Hediye',
      gems: 250,
      removeAds: true,
      priceDisplay: '₺99,99',
      badge: 'REKLAMSIZ',
      icon: '🚫',
    },
  ],
};

export function getProductById(productId) {
  return MONETIZATION_CONFIG.iapProducts.find((p) => p.id === productId || p.yandexId === productId) || null;
}
