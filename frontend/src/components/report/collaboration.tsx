"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, MessageSquare, X } from "lucide-react";
import type { CommentItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { toComment, type CommentRow } from "@/lib/data";

/** Link chỉ-đọc: bảng `shares` (token), người nhận đọc qua RPC `shared_analysis`. */
export function ShareButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<{ id: string; token: string; allow_comments: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    createClient()
      .from("shares")
      .select("id, token, allow_comments")
      .eq("analysis_id", id)
      .eq("revoked", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => setShare(data?.[0] ?? null));
  }, [open, id]);

  async function enable(on: boolean) {
    setLoading(true);
    setErr(null);
    const supabase = createClient();
    if (on) {
      const { data, error } = await supabase.from("shares").insert({ analysis_id: id, allow_comments: true }).select("id, token, allow_comments").single();
      if (error) setErr(error.message);
      setShare(data);
    } else if (share) {
      await supabase.from("shares").update({ revoked: true }).eq("id", share.id);
      setShare(null);
    }
    setLoading(false);
  }

  async function toggleComments(v: boolean) {
    if (!share) return;
    await createClient().from("shares").update({ allow_comments: v }).eq("id", share.id);
    setShare({ ...share, allow_comments: v });
  }

  const link = share && typeof window !== "undefined" ? `${location.origin}/share/${share.token}` : "";
  return (
    <div className="relative">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)}>
        <Link2 /> Chia sẻ
      </Button>
      {open && (
        <div className="absolute right-0 top-10 z-40 w-80 space-y-3 border bg-card p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="font-mono text-xs font-bold uppercase tracking-wider">Link chỉ-đọc</div>
            <button onClick={() => setOpen(false)}>
              <X className="size-4" />
            </button>
          </div>
          <label className="flex items-center justify-between text-sm">
            Bật link chia sẻ
            {loading ? <Loader2 className="size-4 animate-spin" /> : <input type="checkbox" checked={!!share} onChange={(e) => enable(e.target.checked)} className="size-4 accent-black" />}
          </label>
          <label className="flex items-center justify-between text-sm">
            Cho phép người xem góp ý
            <input type="checkbox" checked={!!share?.allow_comments} onChange={(e) => toggleComments(e.target.checked)} className="size-4 accent-black" disabled={!share} />
          </label>
          {share && (
            <div className="flex gap-2">
              <Input readOnly value={link} className="font-mono text-xs" />
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  try {
                    navigator.clipboard.writeText(link);
                  } catch {}
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </div>
          )}
          {err && <p className="font-mono text-[11px] text-bad">{err}</p>}
          <p className="text-[11px] text-muted-foreground">Người nhận không cần tài khoản, chỉ xem được báo cáo này. Tắt link là thu hồi ngay.</p>
        </div>
      )}
    </div>
  );
}

/** Góp ý: chủ sở hữu ghi thẳng vào bảng `comments`; người xem qua link dùng RPC `add_shared_comment`. */
export function CommentsButton({ analysisId, shareToken, initial, sections }: { analysisId: string; shareToken?: string; initial: CommentItem[]; sections: string[] }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(initial);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("Mentor");
  const [section, setSection] = useState(sections[0]);
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function reload() {
    const supabase = createClient();
    const { data } = shareToken
      ? await supabase.rpc("shared_comments", { p_token: shareToken })
      : await supabase.from("comments").select("*").eq("analysis_id", analysisId).order("created_at");
    setItems(((data ?? []) as CommentRow[]).map(toComment));
  }

  async function send() {
    if (!text.trim()) return;
    setSending(true);
    setErr(null);
    const supabase = createClient();
    if (shareToken) {
      if (!name.trim()) {
        setSending(false);
        return setErr("Nhập tên của bạn");
      }
      const { error } = await supabase.rpc("add_shared_comment", { p_token: shareToken, p_section: section, p_name: name, p_role: role, p_body: text });
      if (error) setErr(error.message);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("comments")
        .insert({ analysis_id: analysisId, section, body: text, author_name: user?.email?.split("@")[0] ?? "Founder", author_role: "Founder", author_id: user?.id });
      if (error) setErr(error.message);
    }
    setText("");
    setSending(false);
    reload();
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <MessageSquare /> Góp ý{" "}
        <Badge variant="default" className="ml-0.5 px-1">
          {items.length}
        </Badge>
      </Button>
      {open && (
        <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l bg-background shadow-[-8px_0_24px_-12px_rgb(0_0_0/0.2)]">
          <div className="flex h-14 items-center justify-between border-b px-5">
            <div className="font-mono text-xs font-bold uppercase tracking-wider">Góp ý</div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
              <X />
            </Button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {items.length === 0 && <p className="text-sm text-muted-foreground">Chưa có góp ý. Bật link chia sẻ để mentor góp ý trực tiếp trên báo cáo.</p>}
            {items.map((c) => (
              <div key={c.id} className="space-y-1.5 border p-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium">
                    {c.author} <span className="font-mono text-[10px] text-muted-foreground">· {c.role}</span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">{c.at}</span>
                </div>
                <Badge variant="outline">{c.section}</Badge>
                <p className="text-sm">{c.text}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t p-3">
            {shareToken && (
              <div className="grid grid-cols-2 gap-2">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên của bạn" className="h-8 text-xs" />
                <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Vai trò" className="h-8 text-xs" />
              </div>
            )}
            <select value={section} onChange={(e) => setSection(e.target.value)} className="h-8 w-full border bg-background px-2 font-mono text-xs">
              {sections.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Viết góp ý…" className="min-h-16" />
            {err && <p className="font-mono text-[11px] text-bad">{err}</p>}
            <Button className="w-full" size="sm" onClick={send} disabled={sending}>
              {sending && <Loader2 className="animate-spin" />} Gửi góp ý
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
