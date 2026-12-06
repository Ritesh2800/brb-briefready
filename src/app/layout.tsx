import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Clarifi — Turn messy client requests into crystal-clear project briefs",
  description: "Turn unclear client requests into clear project briefs.",
};

// Applies the saved Light / Dark theme before first paint so returning users don't see a flash.
// The app itself forces the light theme on the sign-in screens.
const THEME_BOOT_SCRIPT = `try{if(localStorage.getItem('briefready_theme_v1')==='dark'){var r=document.documentElement;r.setAttribute('data-theme','dark');r.classList.add('dark');r.style.colorScheme='dark'}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme="light"
      style={{ colorScheme: "light" }}
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="bg-[var(--br-bg)] text-[var(--br-fg)] antialiased selection:bg-neutral-900 selection:text-white dark:selection:bg-white dark:selection:text-neutral-950">
        {children}
      </body>
    </html>
  );
}
