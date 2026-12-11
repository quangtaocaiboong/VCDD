import { createClient } from "./supabase/client";

const BASE = process.env.NEXT_PUBLIC_AGENT_API_URL ?? "http://localhost:8000";

/** Gọi backend agent kèm JWT Supabase của user */
export async function agentFetch<T>(path: string, body?: unknown): Promise<T> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Bạn cần đăng nhập lại");
  let r: Response;
  try {
    r = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(`Không kết nối được backend tại ${BASE}. Backend đã chạy chưa?`);
  }
  if (!r.ok) {
    let detail = r.statusText;
    try {
      detail = (await r.json()).detail ?? detail;
    } catch {}
    throw new Error(`Backend lỗi ${r.status}: ${detail}`);
  }
  return r.json();
}
