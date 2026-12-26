import "./village-fonts.css";

export default function VillageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html className="village-document" lang="en" data-pokit-app="1">
      <body>{children}</body>
    </html>
  );
}
