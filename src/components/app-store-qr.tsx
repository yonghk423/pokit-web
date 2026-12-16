import { QRCodeSVG } from "qrcode.react";

import { appStoreUrl } from "@/config/site";
import type { Locale } from "@/i18n/config";

// Version 7 has 45 modules. With four quiet modules per side, 106px gives each module two whole pixels.
export const appStoreQrOptions = { size: 106, minVersion: 7, marginSize: 4, level: "M" } as const;

const scanLabels = {
  ko: "Daylight 앱 App Store QR 코드",
  en: "Daylight App Store QR code",
  ja: "Daylightアプリ App Store QRコード",
  "zh-TW": "Daylight App Store QR 碼",
};

export function AppStoreQr({ locale }: { locale: Locale }) {
  const url = appStoreUrl(locale);
  return (
    <a
      href={url}
      aria-label={scanLabels[locale]}
      className="inline-flex shrink-0 rounded-lg bg-white ring-1 ring-black/10 focus-visible:outline-2 focus-visible:outline-offset-4"
    >
      <QRCodeSVG
        value={url}
        {...appStoreQrOptions}
        title={scanLabels[locale]}
        className="rounded-lg"
      />
    </a>
  );
}
