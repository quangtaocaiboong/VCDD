"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "flex h-9 w-full border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

type TextareaProps = React.ComponentProps<"textarea"> & {
  /** Số dòng tối thiểu (mặc định 3) */
  minRows?: number;
  /** Tự giãn theo nội dung tới tối đa ngần này dòng, quá thì cuộn. Bỏ trống = không tự giãn. */
  maxRows?: number;
};

export function Textarea({ className, minRows = 3, maxRows, value, ref, ...props }: TextareaProps) {
  const inner = React.useRef<HTMLTextAreaElement | null>(null);
  React.useImperativeHandle(ref, () => inner.current as HTMLTextAreaElement);

  React.useLayoutEffect(() => {
    const el = inner.current;
    if (!el || !maxRows) return;
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
    const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    const extra = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + border;
    const min = line * minRows + extra;
    const max = line * maxRows + extra;
    el.style.height = "auto";
    const full = el.scrollHeight + border;
    el.style.height = `${Math.min(max, Math.max(min, full))}px`;
    el.style.overflowY = full > max ? "auto" : "hidden";
  }, [value, minRows, maxRows]);

  return (
    <textarea
      ref={inner}
      rows={minRows}
      value={value}
      className={cn(
        "flex w-full border border-input bg-background px-3 py-2 text-sm leading-6 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50",
        maxRows ? "resize-none" : "min-h-20",
        className,
      )}
      {...props}
    />
  );
}
