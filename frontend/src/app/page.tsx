import { CATEGORY_LIST } from "@/constants/categories";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
      <section className="glass-surface rounded-2xl p-8 shadow-glass">
        <h1 className="text-readable-shadow text-3xl font-semibold tracking-tight text-white">
          Web Vision
        </h1>
        <p className="text-readable-shadow mt-3 text-sm text-slate-100/90">
          现代极简低不透明度多媒体资源私享与聚合平台（视频区 / 音乐区 / 图片区 / 小说区）
        </p>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {CATEGORY_LIST.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-white/25 bg-white/15 px-4 py-3 backdrop-blur-md"
            >
              <div className="text-readable-shadow text-base font-medium text-white">
                {item.label}
              </div>
              <div className="text-readable-shadow mt-1 text-xs text-slate-100/80">
                {item.extensions.join(" / ")}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
