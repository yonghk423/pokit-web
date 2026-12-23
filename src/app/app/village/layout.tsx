export default function VillageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-pokit-app="1">
      <body>{children}</body>
    </html>
  );
}
