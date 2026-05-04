import { UserLayout } from "@/components/layout/UserLayout";
import { useGetNewsItem, useListNews } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { ArrowLeft, CalendarDays, Newspaper, ChevronRight } from "lucide-react";
import { Link, useLocation } from "wouter";

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export default function NewsDetail({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { data: item, isLoading } = useGetNewsItem(id);
  const { data: allNews = [] } = useListNews();

  const others = allNews.filter(n => n.id !== id).slice(0, 3);

  return (
    <UserLayout>
      <div className="flex-1 bg-background">

        {/* Header */}
        <div className="px-5 pt-10 pb-4 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => setLocation("/news")}
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </motion.button>
          <Link href="/news">
            <h1 className="text-lg font-black grad-text cursor-pointer">News &amp; Updates</h1>
          </Link>
        </div>

        {isLoading ? (
          <div className="px-5 space-y-4 pb-8">
            <div className="h-8 rounded-xl shimmer w-3/4" />
            <div className="h-4 rounded-lg shimmer w-1/3" />
            <div className="space-y-3 mt-6">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="h-4 rounded-lg shimmer" style={{ width: `${70 + Math.random() * 30}%` }} />
              ))}
            </div>
          </div>
        ) : item ? (
          <div className="px-5 pb-8 space-y-5">

            {/* Article card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="rounded-2xl p-5"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              {/* Meta */}
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-3">
                <div className="w-5 h-5 rounded-md flex items-center justify-center"
                  style={{ background: "rgba(0,194,255,0.12)" }}>
                  <Newspaper className="w-3 h-3" style={{ color: "#00C2FF" }} />
                </div>
                <span>InvestPro</span>
                <span className="text-white/20">·</span>
                <CalendarDays className="w-3 h-3" />
                <span>{formatDate(item.publishedAt)}</span>
              </div>

              {/* Title */}
              <h1 className="text-xl font-black text-foreground mb-5 leading-snug">{item.title}</h1>

              {/* Divider */}
              <div className="border-t border-white/5 mb-5" />

              {/* Content */}
              <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {item.description}
              </div>
            </motion.div>

            {/* More posts */}
            {others.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-muted-foreground mb-3 uppercase tracking-wide">More Updates</h2>
                <div className="space-y-2">
                  {others.map((n, i) => (
                    <motion.div
                      key={n.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.05 }}
                    >
                      <Link href={`/news/${n.id}`}>
                        <div
                          className="rounded-2xl p-4 flex items-center gap-3 cursor-pointer active:scale-[0.98] transition-transform"
                          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                        >
                          <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                            style={{ background: "rgba(0,194,255,0.1)" }}>
                            <Newspaper className="w-4 h-4" style={{ color: "#00C2FF" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-foreground line-clamp-1">{n.title}</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {formatDate(n.publishedAt)}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 opacity-50" />
                        </div>
                      </Link>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <Newspaper className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-sm text-muted-foreground">Post not found.</p>
            <Link href="/news">
              <button className="mt-4 text-sm text-[#00C2FF] hover:underline">← Back to all news</button>
            </Link>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
