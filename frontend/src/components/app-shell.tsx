"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BookOpen, Gauge, LayoutGrid, LogOut, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { ViewModeProvider, ViewModeToggle } from "./view-mode";
import { TooltipProvider } from "./ui/tooltip";

const nav = [
  { href: "/dashboard", label: "Dự án", icon: LayoutGrid },
  { href: "/new", label: "Phân tích mới", icon: Plus },
  { href: "/evaluation", label: "Đánh giá hệ thống", icon: Gauge },
  { href: "/methodology", label: "Phương pháp", icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState("");
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);
  return (
    <ViewModeProvider>
      <TooltipProvider delayDuration={150}>
        <div className="flex min-h-screen">
          <aside className="sticky top-0 hidden h-screen print:!hidden w-56 shrink-0 flex-col border-r bg-card md:flex">
            <div className="flex h-14 items-center border-b px-5 font-mono text-sm font-bold tracking-widest">▲ VCDD</div>
            <nav className="flex-1 space-y-px p-2">
              {nav.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || (href === "/dashboard" && pathname.startsWith("/analysis"));
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 font-mono text-xs uppercase tracking-wider transition-colors",
                      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <div className="space-y-px border-t p-2">
              <button
                onClick={async () => {
                  await createClient().auth.signOut();
                  router.push("/login");
                  router.refresh();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 font-mono text-xs uppercase tracking-wider text-muted-foreground hover:bg-accent"
              >
                <LogOut className="size-3.5" /> Đăng xuất
              </button>
            </div>
            <div className="border-t p-4 font-mono text-[10px] leading-relaxed text-muted-foreground">
              Công cụ tham khảo.
              <br />
              Không phải tư vấn đầu tư.
            </div>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex print:hidden h-14 items-center justify-between border-b bg-background/90 px-6 backdrop-blur">
              <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">SaaS Due Diligence · Multi-agent</div>
              <div className="flex items-center gap-3">
                <span className="hidden font-mono text-[11px] uppercase tracking-wider text-muted-foreground sm:inline">Chế độ xem</span>
                <ViewModeToggle />
                <div className="flex size-8 items-center justify-center border bg-muted font-mono text-xs font-bold uppercase" title={email}>{email.slice(0, 2) || "··"}</div>
              </div>
            </header>
            <main className="flex-1">{children}</main>
          </div>
        </div>
      </TooltipProvider>
    </ViewModeProvider>
  );
}
