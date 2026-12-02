import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Web Vision — 多媒体资源私享与聚合平台",
  description: "现代极简半透明风视频、音乐、图片、小说私享与聚合平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="relative min-h-screen font-sans text-slate-50 selection:bg-sky-400/40 selection:text-white">
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 bg-slate-900 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/images/bg-main.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 bg-gradient-to-b from-slate-950/20 via-slate-950/10 to-slate-950/30"
        />
        {children}
      </body>
    </html>
  );
}
