import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiFetch, setAuthSession } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import usePageTitle from "@/hooks/usePageTitle";

export default function ImpersonatePage() {
  usePageTitle("PramanPay | Impersonation");

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get("code");
    const userName = searchParams.get("name") || "User";

    if (!code) {
      setError("Invalid impersonation link.");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/users/impersonate-exchange", {
          method: "POST",
          body: JSON.stringify({ code }),
        });
        if (cancelled) return;
        const accessToken = res?.access_token;
        if (!accessToken) {
          setError("Impersonation link expired or already used.");
          return;
        }
        sessionStorage.setItem("impersonated_as", userName);
        setAuthSession(
          accessToken,
          { id: res.user_id || "impersonated", email: res.email || "impersonated@local" },
          { scope: "session" }
        );
        await refreshProfile().catch((err: any) => {
          console.error("Failed to load impersonated profile:", err);
        });
        if (!cancelled) {
          navigate("/dashboard", { replace: true });
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Impersonation link expired or invalid.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, navigate, refreshProfile]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <p className="text-destructive font-medium">{error}</p>
          <button onClick={() => window.close()} className="text-sm text-muted-foreground underline">
            Close this tab
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-muted-foreground text-sm">Setting up impersonated session...</p>
      </div>
    </div>
  );
}
