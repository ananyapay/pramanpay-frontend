import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  isChunkError: boolean;
}

const isDynamicImportError = (error: Error | null): boolean => {
  if (!error) return false;
  const msg = (error.message || "").toLowerCase();
  const name = (error.name || "").toLowerCase();
  const stack = (error.stack || "").toLowerCase();
  return (
    msg.includes("dynamically imported module") ||
    msg.includes("loading chunk") ||
    msg.includes("failed to fetch") ||
    msg.includes("importing a module script failed") ||
    msg.includes("error loading dynamically imported module") ||
    msg.includes("mime type") ||
    msg.includes(".js") ||
    name.includes("chunkloaderror") ||
    stack.includes("dynamically imported module")
  );
};

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    isChunkError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      isChunkError: isDynamicImportError(error),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[ErrorBoundary caught an error]:", error, errorInfo);

    if (isDynamicImportError(error)) {
      this.attemptAutoReload();
    }
  }

  public componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.children !== this.props.children) {
      this.setState({ hasError: false, error: null, isChunkError: false });
    }
  }

  private attemptAutoReload = () => {
    try {
      const lastReload = parseInt(sessionStorage.getItem("last_chunk_reload") || "0", 10);
      const now = Date.now();
      // Allow reload if more than 3 seconds have passed to prevent infinite loops
      if (now - lastReload > 3000) {
        sessionStorage.setItem("last_chunk_reload", String(now));
        window.location.reload();
      }
    } catch (_) {
      window.location.reload();
    }
  };

  private handleReset = () => {
    this.setState({ hasError: false, error: null, isChunkError: false });
  };

  public render() {
    if (this.state.hasError) {
      // If it's a dynamic module import error caused by a new build deployment
      if (this.state.isChunkError || isDynamicImportError(this.state.error)) {
        // Trigger auto-reload immediately
        this.attemptAutoReload();

        return (
          <div className="min-h-[50vh] flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-card border border-primary/20 rounded-2xl p-6 text-center shadow-lg space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <RefreshCw className="w-6 h-6 animate-spin text-primary" />
              </div>
              <h2 className="text-lg font-heading font-bold text-foreground">
                Updating Platform to Latest Version...
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                A new version was updated on the server. Refreshing automatically to load the latest version...
              </p>
              <div className="pt-2">
                <Button size="sm" onClick={() => window.location.reload()} className="gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh Now
                </Button>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="min-h-[50vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-card border border-destructive/30 rounded-2xl p-6 text-center shadow-lg space-y-4">
            <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-heading font-bold text-foreground">
              {this.props.fallbackTitle || "Something went wrong"}
            </h2>
            <p className="text-sm text-muted-foreground break-words font-mono bg-muted/40 p-3 rounded-lg text-left">
              {this.state.error?.message || "An unexpected error occurred while rendering this page."}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="outline" size="sm" onClick={this.handleReset}>
                <RefreshCw className="w-4 h-4 mr-1.5" /> Try Again
              </Button>
              <Button size="sm" onClick={() => window.location.reload()}>
                Reload Page
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
