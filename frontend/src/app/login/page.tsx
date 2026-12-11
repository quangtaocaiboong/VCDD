"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setLoading(false);
    if (error) return setError(error.message);
    if (mode === "signup") {
      setError(null);
      setInfo("Đã gửi email xác nhận. Mở email và bấm link để kích hoạt tài khoản, rồi đăng nhập.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  async function google() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } });
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="grid-bg relative hidden flex-col justify-between border-r bg-muted/40 p-10 lg:flex">
        <div className="font-mono text-sm font-bold tracking-widest">▲ VCDD</div>
        <div className="space-y-6">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Multi-agent due diligence</p>
          <h1 className="max-w-md text-4xl font-bold leading-tight">Một hội đồng đầu tư AI cho ý tưởng SaaS của bạn.</h1>
          <div className="grid max-w-md grid-cols-3 border bg-background font-mono text-xs">
            {[
              ["14", "agent"],
              ["6", "trụ cột"],
              ["3", "hướng pivot"],
            ].map(([n, l]) => (
              <div key={l} className="border-r p-4 last:border-r-0">
                <div className="text-2xl font-bold">{n}</div>
                <div className="uppercase tracking-wider text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">Công cụ tham khảo — không phải tư vấn đầu tư.</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              <Lock className="size-3" /> Truy cập riêng tư
            </div>
            <h2 className="text-2xl font-bold">{mode === "signin" ? "Đăng nhập" : "Tạo tài khoản"}</h2>
          </div>


          <Button type="button" variant="outline" className="w-full" onClick={google}>
            Tiếp tục với Google
          </Button>
          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="font-mono text-[10px] uppercase text-muted-foreground">hoặc</span>
            <Separator className="flex-1" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="founder@startup.vn" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Mật khẩu</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="font-mono text-xs text-bad">{error}</p>}
          {info && <p className="border border-good/40 bg-good-soft px-3 py-2 text-xs">{info}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {mode === "signin" ? "Đăng nhập" : "Đăng ký"} <ArrowRight />
          </Button>
          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="w-full font-mono text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            {mode === "signin" ? "Chưa có tài khoản? Đăng ký" : "Đã có tài khoản? Đăng nhập"}
          </button>
        </form>
      </div>
    </div>
  );
}
