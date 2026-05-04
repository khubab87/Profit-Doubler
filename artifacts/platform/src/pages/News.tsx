import { UserLayout } from "@/components/layout/UserLayout";
import { useListNews } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Newspaper, CalendarDays, ChevronRight } from "lucide-react";
import { Link } from "wouter";

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function preview(text: string, max = 130) {
  return text.length <= max ? text : text.slice(0, max).trimEnd() + "…";
}

export default function News() {
  const { data: news = [], isLoading } = useListNews();

  return (
    <UserLayout>
      <div className="flex-1 bg-background">

        {/* Header */}
        <div className="px-5 pt-10 pb-6">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "rgba(0,194,255,0.12)" }}>
              <Newspaper className="w-4 h-4" style={{ color: "#00C2FF" }} />
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              <span className="grad-text">News &amp; Updates</span>
            </h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1 ml-10">
            Platform announcements and latest news
          </p>
        </div>

        {isLoading ? (
          <div className="px-5 space-y-3 pb-8">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-28 rounded-2xl shimmer" />
            ))}
          </div>
        ) : news.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mx-5 rounded-2xl p-12 text-center"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}
          >
            <Newspaper className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium text-muted-foreground mb-1">No announcements yet</p>
            <p className="text-xs text-muted-foreground opacity-60">Check back soon for platform updates.</p>
          </motion.div>
        ) : (
          <div className="px-5 pb-8 space-y-3">
            <AnimatePresence initial={false}>
              {news.map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.04 }}
                >
                  <Link href={`/news/${item.id}`}>
                    <motion.div
                      whileTap={{ scale: 0.98 }}
                      className="rounded-2xl p-4 flex items-start gap-3 cursor-pointer"
                      style={{
                        background: i === 0 ? "rgba(0,194,255,0.05)" : "rgba(255,255,255,0.04)",
                        border: i === 0 ? "1px solid rgba(0,194,255,0.15)" : "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: i === 0 ? "rgba(0,194,255,0.15)" : "rgba(255,255,255,0.06)" }}>
                        <Newspaper className="w-5 h-5"
                          style={{ color: i === 0 ? "#00C2FF" : "rgba(255,255,255,0.35)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-bold text-sm text-foreground line-clamp-1">{item.title}</p>
                          {i === 0 && (
                            <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-full"
                              style={{ background: "rgba(0,194,255,0.2)", color: "#00C2FF", border: "1px solid rgba(0,194,255,0.3)" }}>
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed mb-2">
                          {preview(item.description)}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <CalendarDays className="w-3 h-3" />
                          <span>{formatDate(item.publishedAt)}</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 mt-1 opacity-40" />
                    </motion.div>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
