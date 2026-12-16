import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast";
import { ChevronDown, ChevronUp, Copy, Check, Terminal } from "lucide-react";

export function Toaster() {
  const { toasts } = useToast();
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedLogs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyLog = async (id: string, text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const t = document.createElement("textarea");
        t.value = text;
        t.style.position = "fixed";
        t.style.left = "-9999px";
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        document.body.removeChild(t);
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, variant, ...props }: any) {
        const isDestructive = variant === "destructive";
        const descText = typeof description === "string" ? description : "";
        const isExpanded = !!expandedLogs[id];

        // Format a comprehensive error log string
        const logContent = JSON.stringify(
          {
            timestamp: new Date().toISOString(),
            title: typeof title === "string" ? title : "Notification",
            message: descText,
            url: window.location.href,
          },
          null,
          2
        );

        return (
          <Toast key={id} variant={variant} {...props} className="flex-col items-start gap-1 p-4 shadow-xl">
            <div className="flex items-start justify-between w-full gap-2">
              <div className="grid gap-1 flex-1 pr-6">
                {title && <ToastTitle className="text-xs font-bold leading-tight">{title}</ToastTitle>}
                {description && <ToastDescription className="text-xs opacity-90 leading-tight">{description}</ToastDescription>}
              </div>
              <ToastClose />
            </div>

            {/* Error Log Toggle & Copy Option for Destructive/Error Toasts */}
            {isDestructive && (
              <div className="w-full mt-2 pt-2 border-t border-destructive-foreground/20 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleExpand(id)}
                    className="inline-flex items-center gap-1 font-semibold text-destructive-foreground/90 hover:text-destructive-foreground underline-offset-2 hover:underline transition-colors cursor-pointer"
                  >
                    <Terminal className="w-3 h-3" />
                    <span>{isExpanded ? "Hide Error Log" : "View Exact Log & Code"}</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => copyLog(id, logContent)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/20 hover:bg-black/30 text-destructive-foreground font-mono font-medium transition-colors cursor-pointer"
                    title="Copy full error details"
                  >
                    {copiedId === id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-300" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Log</span>
                      </>
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-1.5 p-2 rounded bg-black/30 font-mono text-[10px] leading-relaxed max-h-36 overflow-auto text-destructive-foreground/95 border border-black/20">
                    <pre className="whitespace-pre-wrap break-all">{logContent}</pre>
                  </div>
                )}
              </div>
            )}

            {action}
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
