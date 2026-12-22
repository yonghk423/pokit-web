import { fontVariables } from "@/lib/fonts";

export default function VillageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={fontVariables} data-pokit-app="1">
      <body>{children}</body>
    </html>
  );
}
