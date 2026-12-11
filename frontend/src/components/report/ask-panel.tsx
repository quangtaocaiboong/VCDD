"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Bot, Loader2, Send, X } from "lucide-react";
import type { Analysis } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { agentFetch } from "@/lib/api";

type Msg = { role: "user" | "agent"; agent?: string; text: string; citations?: string[] };
const Ctx = createContext<{ open: (q?: string, pillar?: string) => void; enabled: boolean }>({ open: () => {}, enabled: false });
export const useAsk = () => useContext(Ctx);

export function AskProvider({ a, disabled = false, children }: { a: Analysis; disabled?: boolean; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, loading]);

  async function ask(q: string, pillar?: string) {
    if (!q.trim()) return;
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    let reply: Msg;
    try {
      const j = await agentFetch<{ agent: string; answer: string; citations: string[] }>(`/analyses/${a.id}/ask`, { question: q, pillar });
      reply = { role: "agent", agent: j.agent, text: j.answer, citations: j.citations };
    } catch (e) {
      reply = { role: "agent", agent: "Lỗi", text: (e as Error).message };
    }
    setMsgs((m) => [...m, reply]);
    setLoading(false);
  }

  const open = (q?: string, pillar?: string) => {
    if (disabled) return;
    setShow(true);
    if (q) ask(q, pillar);
  };

  return (
    <Ctx.Provider value={{ open, enabled: !disabled }}>
      {children}
      {show && (
        <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l bg-background shadow-[-8px_0_24px_-12px_rgb(0_0_0/0.2)]">
          <div className="flex h-14 items-center justify-between border-b px-5">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
              <Bot className="size-4" /> Hỏi hội đồng
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShow(false)}>
              <X />
            </Button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Hỏi bất kỳ điều gì về báo cáo — agent đưa ra nhận định sẽ trả lời kèm nguồn.</p>
                {[`Vì sao kết luận là ${a.verdict}?`, "Trụ cột nào cần cải thiện trước và làm thế nào?", "Những con số nào đang là giả định?"].map((s) => (
                  <button key={s} onClick={() => ask(s)} className="block w-full border px-3 py-2 text-left text-sm hover:bg-accent">
                    {s}
                  </button>
                ))}
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="ml-8 bg-primary px-3 py-2 text-sm text-primary-foreground">
                  {m.text}
                </div>
              ) : (
                <div key={i} className="mr-4 space-y-2 border p-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-brand">{m.agent}</div>
                  <p className="text-sm leading-relaxed">{m.text}</p>
                  {!!m.citations?.length && (
                    <div className="flex flex-wrap gap-1">
                      {m.citations.map((c) => (
                        <span key={c} className="border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          ↳ {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}
            {loading && (
              <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Agent đang tra cứu blackboard…
              </div>
            )}
            <div ref={end} />
          </div>
          <form
            className="flex gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Đặt câu hỏi cho hội đồng…" />
            <Button type="submit" size="icon">
              <Send />
            </Button>
          </form>
        </div>
      )}
    </Ctx.Provider>
  );
}
