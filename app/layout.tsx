import "./globals.css";
export const metadata = {
  title: "DEADZONE 3D AI | Intelligent Zombie Survival",
  description:
    "A first-person survival game and classical AI laboratory. United International University.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* Browser extensions may add body attributes before hydration; child markup still uses normal checks. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
