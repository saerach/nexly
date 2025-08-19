import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: 'AvatarChat',
  description: 'Chat with AI-powered avatars.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter&family=Ubuntu:wght@700&display=swap" rel="stylesheet"></link>
      </head>
      <body className="font-body antialiased overflow-hidden">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
