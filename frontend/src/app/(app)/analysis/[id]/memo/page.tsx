"use client";
import { use, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { MemoView } from "@/components/report/memo";
import { createClient } from "@/lib/supabase/client";
import { loadAnalysis } from "@/lib/data";
import type { Analysis } from "@/lib/types";

export default function MemoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [a, setA] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadAnalysis(createClient(), id)
      .then(setA)
      .catch((e) => setError(e.message));
  }, [id]);
  if (error) return <div className="p-10 font-mono text-sm text-bad">{error}</div>;
  if (!a)
    return (
      <div className="flex items-center gap-2 p-10 font-mono text-xs text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Đang tải…
      </div>
    );
  return <MemoView a={a} />;
}
