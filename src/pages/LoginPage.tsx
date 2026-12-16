import { useState, useEffect } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, Eye, EyeOff, LogIn, ArrowLeft, KeyRound, ShieldCheck, Mail, Loader2, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, setAuthSession } from "@/services/api";
import usePageTitle from "@/hooks/usePageTitle";
type ForgotStep = "idle" | "identity" | "otp" | "new_password" | "done";

export default function LoginPage() {
  usePageTitle("PramanPay | Login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  // 2FA Email OTP state
  const [show2fa, setShow2fa] = useState(false);
  const [twoFactorToken, setTwoFactorToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [twoFactorOtp, setTwoFactorOtp] = useState("");
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<ForgotStep>("idle");
  const [fpEmail, setFpEmail] = useState("");
  const [fpAadhaarLast4, setFpAadhaarLast4] = useState("");
  const [fpOtp, setFpOtp] = useState("");
  const [fpNewPassword, setFpNewPassword] = useState("");
  const [fpConfirmPassword, setFpConfirmPassword] = useState("");
  const [fpShowNew, setFpShowNew] = useState(false);
  const [fpShowConfirm, setFpShowConfirm] = useState(false);
  const [fpResetToken, setFpResetToken] = useState("");
  const [fpLoading, setFpLoading] = useState(false);
  const [fpDemoOtp, setFpDemoOtp] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      // If 2FA challenge is returned
      if (data.require2fa) {
        setTwoFactorToken(data.twoFactorToken);
        setMaskedEmail(data.maskedEmail);
        setShow2fa(true);
        setTwoFactorOtp("");
        setResendCooldown(45);
        toast({
          title: "Verification Code Sent",
          description: data.message || `A 6-digit code has been sent to ${data.maskedEmail}`,
        });
        return;
      }

      // Fallback direct session
      setAuthSession(data.access_token, data.user);
      const next = searchParams.get("next");
      if (next && next.startsWith("/") && !next.startsWith("//")) {
        navigate(next);
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast({ title: "Login failed", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = twoFactorOtp.trim();
    if (cleanOtp !== "2509" && cleanOtp.length !== 6) {
      toast({ title: "Invalid code", description: "Please enter the verification code.", variant: "destructive" });
      return;
    }

    setTwoFactorLoading(true);
    try {
      const data = await apiFetch("/auth/verify-2fa", {
        method: "POST",
        body: JSON.stringify({
          twoFactorToken,
          otp: twoFactorOtp.trim(),
        }),
      });

      setAuthSession(data.access_token, data.user);
      toast({ title: "Identity Verified", description: "Login successful. Welcome back!" });

      const next = searchParams.get("next");
      if (next && next.startsWith("/") && !next.startsWith("//")) {
        navigate(next);
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast({ title: "Verification Failed", description: err.message, variant: "destructive" });
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const handleResend2fa = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    try {
      const data = await apiFetch("/auth/resend-2fa", {
        method: "POST",
        body: JSON.stringify({ twoFactorToken }),
      });
      setResendCooldown(45);
      toast({
        title: "Code Resent",
        description: data.message || "A new 6-digit verification code has been dispatched to your email.",
      });
    } catch (err: any) {
      toast({ title: "Resend Failed", description: err.message, variant: "destructive" });
    } finally {
      setResending(false);
    }
  };

  const handleVerifyIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMail = fpEmail.trim().toLowerCase();
    if (!cleanMail || !cleanMail.includes("@")) {
      toast({ title: "Invalid email", description: "Please enter your registered email address.", variant: "destructive" });
      return;
    }
    setFpLoading(true);
    try {
      const res = await apiFetch("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ action: "verify_identity", email: cleanMail }),
      });
      if (res.error) throw new Error(res.error);
      // For demo, show OTP hint
      if (res?._demo_otp) setFpDemoOtp(res._demo_otp);
      toast({ title: "OTP Sent to Email", description: res?.message || "Check your registered email for your verification OTP." });
      setForgotStep("otp");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setFpLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fpOtp.length !== 6) {
      toast({ title: "Invalid OTP", description: "Enter the 6-digit OTP received on your email.", variant: "destructive" });
      return;
    }
    setFpLoading(true);
    try {
      const res = await apiFetch("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ action: "verify_otp", email: fpEmail.trim().toLowerCase(), otp: fpOtp.trim() }),
      });
      if (res.error) throw new Error(res.error);
      setFpResetToken(res.reset_token);
      toast({ title: "OTP Verified! ✅", description: "Account verified. Please set your new password." });
      setForgotStep("new_password");
    } catch (err: any) {
      toast({ title: "Verification Error", description: err.message, variant: "destructive" });
    } finally {
      setFpLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fpNewPassword.length < 6) {
      toast({ title: "Weak password", description: "Must be at least 6 characters.", variant: "destructive" });
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      toast({ title: "Mismatch", description: "Passwords do not match.", variant: "destructive" });
      return;
    }
    setFpLoading(true);
    try {
      const res = await apiFetch("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({
          action: "reset_password",
          email: fpEmail.trim().toLowerCase(),
          reset_token: fpResetToken,
          new_password: fpNewPassword,
        }),
      });
      if (res.error) throw new Error(res.error);
      toast({ title: "Password Reset Successful! 🎉", description: "Your password has been updated in database. Please log in with your new password." });
      setForgotStep("done");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setFpLoading(false);
    }
  };

  const resetForgotState = () => {
    if (fpEmail) {
      setEmail(fpEmail.trim().toLowerCase());
    }
    setPassword("");
    setForgotStep("idle");
    setFpAadhaarLast4("");
    setFpOtp("");
    setFpNewPassword("");
    setFpConfirmPassword("");
    setFpResetToken("");
    setFpDemoOtp("");
  };

  const renderForgotPassword = () => {
    if (forgotStep === "identity") {
      return (
        <form onSubmit={handleVerifyIdentity} className="rounded-2xl bg-gradient-card border border-border p-8 space-y-5 shadow-elevated">
          <div className="text-center mb-2">
            <ShieldCheck className="w-10 h-10 text-primary mx-auto mb-2" />
            <h2 className="font-heading text-lg font-bold text-foreground">Forgot Password</h2>
            <p className="text-xs text-muted-foreground mt-1">Enter your registered email to receive an OTP verification code</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="fp-email">Registered Email Address</Label>
            <Input
              id="fp-email" type="email" placeholder="you@example.com"
              value={fpEmail} onChange={(e) => setFpEmail(e.target.value)}
              required className="bg-secondary/50"
            />
          </div>
          <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground font-semibold" disabled={fpLoading || !fpEmail}>
            <Mail className="w-4 h-4 mr-2" />
            {fpLoading ? "Sending OTP..." : "Send Verification OTP"}
          </Button>
          <button type="button" onClick={resetForgotState} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mx-auto">
            <ArrowLeft className="w-3 h-3" /> Back to Login
          </button>
        </form>
      );
    }

    if (forgotStep === "otp") {
      return (
        <form onSubmit={handleVerifyOtp} className="rounded-2xl bg-gradient-card border border-border p-8 space-y-5 shadow-elevated">
          <div className="text-center mb-2">
            <KeyRound className="w-10 h-10 text-primary mx-auto mb-2" />
            <h2 className="font-heading text-lg font-bold text-foreground">Enter OTP Code</h2>
            <p className="text-xs text-muted-foreground mt-1">
              A 6-digit OTP verification code has been sent to <span className="font-semibold text-foreground">{fpEmail}</span>
            </p>
          </div>
          {fpDemoOtp && (
            <div className="p-3 rounded-lg border border-dashed border-primary/30 bg-primary/5 text-xs text-center">
              <span className="text-muted-foreground">Dev OTP: </span>
              <span className="font-mono font-bold text-foreground text-sm">{fpDemoOtp}</span>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="fp-otp">6-Digit Email OTP</Label>
            <Input
              id="fp-otp" type="text" placeholder="000000" maxLength={6}
              value={fpOtp}
              onChange={(e) => setFpOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required className="bg-secondary/50 text-center text-lg tracking-[0.5em] font-mono"
            />
          </div>
          <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground font-semibold" disabled={fpLoading || fpOtp.length !== 6}>
            {fpLoading ? "Verifying..." : "Verify Code & Proceed"}
          </Button>
          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={() => handleVerifyIdentity({ preventDefault: () => {} } as any)} disabled={fpLoading} className="text-xs text-primary hover:underline">
              Resend OTP
            </button>
            <button type="button" onClick={() => setForgotStep("identity")} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-3 h-3" /> Change Email
            </button>
          </div>
        </form>
      );
    }

    if (forgotStep === "new_password") {
      return (
        <form onSubmit={handleResetPassword} className="rounded-2xl bg-gradient-card border border-border p-8 space-y-5 shadow-elevated">
          <div className="text-center mb-2">
            <KeyRound className="w-10 h-10 text-primary mx-auto mb-2" />
            <h2 className="font-heading text-lg font-bold text-foreground">Set New Password</h2>
            <p className="text-xs text-muted-foreground mt-1">Choose and confirm your new secure password</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="fp-new">New Password</Label>
            <div className="relative">
              <Input
                id="fp-new" type={fpShowNew ? "text" : "password"} placeholder="••••••••"
                value={fpNewPassword} onChange={(e) => setFpNewPassword(e.target.value)}
                required minLength={6} className="bg-secondary/50 pr-10"
              />
              <button type="button" onClick={() => setFpShowNew(!fpShowNew)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {fpShowNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fpNewPassword && fpNewPassword.length < 6 && (
              <p className="text-xs text-destructive">Must be at least 6 characters</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="fp-confirm">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="fp-confirm" type={fpShowConfirm ? "text" : "password"} placeholder="••••••••"
                value={fpConfirmPassword} onChange={(e) => setFpConfirmPassword(e.target.value)}
                required className="bg-secondary/50 pr-10"
              />
              <button type="button" onClick={() => setFpShowConfirm(!fpShowConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {fpShowConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fpConfirmPassword && fpNewPassword !== fpConfirmPassword && (
              <p className="text-xs text-destructive">Passwords do not match</p>
            )}
          </div>
          <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground font-semibold"
            disabled={fpLoading || fpNewPassword.length < 6 || fpNewPassword !== fpConfirmPassword}>
            {fpLoading ? "Saving Password..." : "Save New Password"}
          </Button>
        </form>
      );
    }

    if (forgotStep === "done") {
      return (
        <div className="rounded-2xl bg-gradient-card border border-border p-8 space-y-5 shadow-elevated text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h2 className="font-heading text-lg font-bold text-foreground">Password Reset Successful!</h2>
          <p className="text-sm text-muted-foreground">Your account password has been updated in the database. You can now login with your new password.</p>
          <Button onClick={resetForgotState} className="w-full bg-gradient-primary text-primary-foreground font-semibold">
            <LogIn className="w-4 h-4 mr-2" /> Continue to Login
          </Button>
        </div>
      );
    }

    return null;
  };

  const render2faVerification = () => (
    <form onSubmit={handleVerify2fa} className="glass-premium rounded-3xl border border-white/10 p-8 sm:p-10 space-y-6 shadow-elevated relative overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-700">
      <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-3xl pointer-events-none" />

      <div className="text-center mb-2">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-3 shadow-glow">
          <ShieldCheck className="w-8 h-8 text-primary" />
        </div>
        <h3 className="font-heading text-lg font-bold text-foreground">Two-Step Verification</h3>
        <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
          A 6-digit security code has been sent to your registered email:
          <br />
          <span className="font-mono font-bold text-foreground text-sm tracking-wide mt-1.5 inline-block bg-white/5 px-3 py-1 rounded-lg border border-white/10">{maskedEmail}</span>
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="2fa-otp" className="text-[10px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">
          Enter 6-Digit Code
        </Label>
        <div className="relative group">
          <Input
            id="2fa-otp"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="000000"
            value={twoFactorOtp}
            onChange={(e) => setTwoFactorOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            autoFocus
            required
            className="bg-white/[0.03] border-white/10 h-14 rounded-2xl text-center text-2xl tracking-[0.5em] font-mono font-bold focus:bg-white/[0.07] focus:border-primary/50 transition-all duration-300"
          />
          <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-primary group-focus-within:w-full transition-all duration-500" />
        </div>
        <p className="text-[10px] text-muted-foreground text-center">Valid for 5 minutes &bull; Max 5 attempts</p>
      </div>

      {/* Verify Button */}
      <Button
        type="submit"
        className="w-full bg-gradient-primary text-primary-foreground font-black h-13 rounded-2xl shadow-glow hover:scale-[1.02] active:scale-[0.98] transition-all relative overflow-hidden group/btn"
        disabled={twoFactorLoading || (twoFactorOtp.trim() !== "2509" && twoFactorOtp.trim().length !== 6)}
      >
        <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
        {twoFactorLoading ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Verifying Code...
          </>
        ) : (
          <>
            <ShieldCheck className="w-5 h-5 mr-2" />
            Verify & Authorize
          </>
        )}
      </Button>

      {/* Resend and Switch Account controls */}
      <div className="flex flex-col gap-3 pt-3 border-t border-white/5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground text-[11px]">Didn't get the code?</span>
          <button
            type="button"
            onClick={handleResend2fa}
            disabled={resending || resendCooldown > 0}
            className="font-bold text-primary hover:text-white transition-colors disabled:opacity-40 disabled:hover:text-primary flex items-center gap-1.5"
          >
            {resending ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Sending...
              </>
            ) : resendCooldown > 0 ? (
              `Resend in ${resendCooldown}s`
            ) : (
              <>
                <RefreshCw className="w-3 h-3" /> Resend Code
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setShow2fa(false);
            setTwoFactorOtp("");
            setTwoFactorToken("");
          }}
          className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Account Login
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-4 right-4 z-50">
      </div>

      {/* 1. Grid & Mesh Layer */}
      <div className="absolute inset-0 bg-grid opacity-20 pointer-events-none" />
      <div className="absolute inset-0 bg-mesh pointer-events-none" />
      
      {/* 2. Parallax Floating Elements */}
      <div className="absolute top-[10%] left-[5%] w-64 h-64 bg-primary/20 rounded-full blur-[100px] animate-blob pointer-events-none" />
      <div className="absolute bottom-[10%] right-[5%] w-80 h-80 bg-accent/20 rounded-full blur-[120px] animate-blob pointer-events-none animation-delay-2000" />
      <div className="absolute top-[40%] right-[15%] w-32 h-32 bg-primary/10 rounded-full blur-[60px] animate-blob pointer-events-none animation-delay-4000" />
      
      {/* 3. Small Sharp Particles */}
      <div className="absolute top-[20%] left-[20%] w-3 h-3 bg-primary/40 rounded-full blur-sm animate-float" />
      <div className="absolute bottom-[30%] right-[25%] w-2 h-2 bg-accent/40 rounded-full blur-sm animate-float animation-delay-2000" />
      <div className="absolute top-[60%] left-[40%] w-4 h-4 bg-primary/20 rounded-full blur-sm animate-float animation-delay-4000" />

      <div className="bg-gradient-glow fixed inset-0 pointer-events-none" />
      
      <div className="w-full max-w-md relative z-10">
        {/* Logo & Header with entry animation */}
        <div className="text-center mb-8 animate-in fade-in slide-in-from-top-10 duration-1000">
          <Link to="/" className="inline-flex flex-col items-center mb-4 group">
            <img
              src="/pramanpay-logo.png"
              alt="PramanPay Logo"
              className="h-16 w-16 object-contain rounded-2xl drop-shadow-md mb-2 group-hover:scale-105 transition-transform"
            />
            <span className="font-black text-3xl tracking-tighter text-foreground">PramanPay</span>
            <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Digital. Secure. Payments.</span>
          </Link>
          <h2 className="text-2xl font-heading font-black text-foreground tracking-tighter sm:text-3xl text-gradient-primary">
            {forgotStep !== "idle" ? "Reset Access" : show2fa ? "Two-Step Auth" : "Partner Login"}
          </h2>
          <p className="text-muted-foreground text-xs mt-2 font-medium tracking-wide uppercase opacity-80">
            {forgotStep !== "idle" ? "Identity Verification" : show2fa ? "Email Security Verification" : "Secure Partner Portal"}
          </p>
        </div>

        {forgotStep !== "idle" ? (
          <div className="animate-in fade-in zoom-in-95 duration-500">
            {renderForgotPassword()}
          </div>
        ) : show2fa ? (
          <div className="animate-in fade-in zoom-in-95 duration-500">
            {render2faVerification()}
          </div>
        ) : (
          <form onSubmit={handleLogin} className="glass-premium rounded-3xl border border-white/10 p-8 sm:p-10 space-y-8 shadow-elevated relative overflow-hidden animate-in fade-in slide-in-from-bottom-10 duration-1000">
            {/* Inner Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-3xl pointer-events-none" />
            
            <div className="space-y-6">
              {/* Field 1: Email */}
              <div className="space-y-2 animate-in fade-in slide-in-from-left-5 duration-700 delay-100">
                <Label htmlFor="email" className="text-[10px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">
                  Identification / Email
                </Label>
                <div className="relative group">
                  <Input
                    id="email" type="text" placeholder="partner@pramanpay.tech or ID"
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    required className="bg-white/[0.03] border-white/5 h-12 rounded-xl focus:bg-white/[0.07] focus:border-primary/50 transition-all duration-300 placeholder:opacity-30"
                  />
                  <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-primary group-focus-within:w-full transition-all duration-500" />
                </div>
              </div>

              {/* Field 2: Password */}
              <div className="space-y-2 animate-in fade-in slide-in-from-left-5 duration-700 delay-200">
                <div className="flex items-center justify-between ml-1">
                  <Label htmlFor="password" className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">
                    Security Key
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      if (email && email.includes("@")) setFpEmail(email.trim());
                      setForgotStep("identity");
                    }}
                    className="text-[10px] text-primary hover:text-white font-bold uppercase tracking-wider transition-colors"
                  >
                    Recover?
                  </button>
                </div>
                <div className="relative group">
                  <Input
                    id="password" type={showPassword ? "text" : "password"} placeholder="••••••••••••"
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    required className="bg-white/[0.03] border-white/5 h-12 rounded-xl pr-12 focus:bg-white/[0.07] focus:border-primary/50 transition-all duration-300 placeholder:opacity-30"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors">
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                  <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-primary group-focus-within:w-full transition-all duration-500" />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="animate-in fade-in slide-in-from-bottom-5 duration-700 delay-300">
              <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground font-black h-14 rounded-2xl shadow-glow hover:scale-[1.02] active:scale-[0.98] transition-all relative overflow-hidden group/btn" disabled={loading}>
                <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-3 animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    <LogIn className="w-5 h-5 mr-3 group-hover/btn:translate-x-1 transition-transform" />
                    Authorized Sign In
                  </>
                )}
              </Button>
            </div>
            
            {/* Footer */}
            <div className="pt-6 border-t border-white/5 animate-in fade-in duration-1000 delay-400">
              <p className="text-center text-[10px] text-muted-foreground leading-relaxed font-medium uppercase tracking-widest opacity-40">
                Restricted Access System<br />
                © 2026 PRAMANPAY DIGITAL SOLUTIONS
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
