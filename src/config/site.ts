/** POKIT is the editorial website; Daylight is the photo diary app. */
export const site = {
  name: "POKIT",
  tagline: "",
  siteUrl: "https://www.pokitstory.com",
  supportEmail: "pokit.app.help@gmail.com",
  appStoreId: "6762331629",
  // Use Apple's full product URLs so desktop browsers can open the listing directly.
  appStoreUrls: {
    ko: "https://apps.apple.com/kr/app/daylight-%EC%82%AC%EC%A7%84-%EB%8B%A4%EC%9D%B4%EC%96%B4%EB%A6%AC/id6762331629",
    en: "https://apps.apple.com/us/app/daylight-photo-diary/id6762331629",
    ja: "https://apps.apple.com/jp/app/daylight-%E5%86%99%E7%9C%9F%E6%97%A5%E8%A8%98/id6762331629",
    "zh-TW": "https://apps.apple.com/tw/app/daylight-%E7%85%A7%E7%89%87%E6%97%A5%E8%A8%98/id6762331629",
  },
} as const;

export function appStoreUrl(locale: keyof typeof site.appStoreUrls) {
  return site.appStoreUrls[locale];
}

/** Official display name; identifiers and links keep their existing values. */
export function appName(_locale: keyof typeof site.appStoreUrls) {
  // Retain the locale argument for existing callers; the brand is the same in every language.
  void _locale;
  return "Daylight";
}

/** The editorial website keeps its own brand, separate from the app. */
export function siteName() {
  return "POKIT";
}
