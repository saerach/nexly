
import type { Metadata } from 'next';
import '../globals.css';

export const metadata: Metadata = {
  title: 'App Preview',
  description: 'Live preview of the generated application.',
};

export default function AppPreviewLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body>
        {children}
      </body>
    </html>
  );
}
