import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Clock, CheckCircle2, ShieldAlert, Sun, Moon } from "lucide-react";
import logo from "@/assets/smartpark-logo.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { loginUser } from "../api/authApi";

function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(false);

  // Dark Mode State & Synchronization
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDarkMode]);
  
  // Modal States
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes = 900 seconds

  // Format seconds to MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(Math.max(0, seconds) / 60);
    const secs = Math.max(0, seconds) % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Helper functions for per-account lockout
  const getNormalizedId = useCallback((id: string) => {
    return id.toLowerCase().trim();
  }, []);

  const getLockoutKey = useCallback((id: string) => {
    const norm = getNormalizedId(id);
    return norm ? `smartpark_lock_${norm}` : "";
  }, [getNormalizedId]);

  const getAttemptsKey = useCallback((id: string) => {
    const norm = getNormalizedId(id);
    return norm ? `smartpark_attempts_${norm}` : "";
  }, [getNormalizedId]);

  // Load lockout state for a specific identifier
  const checkAndApplyLockState = useCallback((identifier: string) => {
    const norm = getNormalizedId(identifier);
    if (!norm) {
      setIsLocked(false);
      setIsLockModalOpen(false);
      setLockUntil(null);
      setTimeLeft(900);
      setErrorMessage("");
      return;
    }

    const lockKey = getLockoutKey(norm);
    const lockUntilStr = sessionStorage.getItem(lockKey);
    if (lockUntilStr) {
      const until = parseInt(lockUntilStr, 10);
      const remaining = Math.ceil((until - Date.now()) / 1000);
      if (remaining > 0) {
        setIsLocked(true);
        setLockUntil(until);
        setTimeLeft(remaining);
        setErrorMessage("Too many failed login attempts for this account. Account locked for 15 minutes.");
        return;
      } else {
        sessionStorage.removeItem(lockKey);
      }
    }

    setIsLocked(false);
    setIsLockModalOpen(false);
    setLockUntil(null);
    setTimeLeft(900);
    setErrorMessage("");
  }, [getNormalizedId, getLockoutKey]);

  // Auto-redirect if authenticated + load remembered identifier & reset fields properly
  useEffect(() => {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        const role = user.role?.toUpperCase();
        if (role === "ADMIN" || role === "SUPER_ADMIN") {
          navigate("/admin/dashboard", { replace: true });
          return;
        } else if (role === "GUARD") {
          navigate("/guard", { replace: true });
          return;
        } else {
          navigate("/StudentHome", { replace: true });
          return;
        }
      } catch {
        // Continue if invalid user JSON
      }
    }

    const rememberedId = localStorage.getItem("remembered_identifier");
    if (rememberedId) {
      setEmail(rememberedId);
      setRememberDevice(true);
      checkAndApplyLockState(rememberedId);
    } else {
      setEmail("");
      setPassword("");
      setErrorMessage("");
    }
  }, [navigate, checkAndApplyLockState]);

  // Continuous countdown timer
  useEffect(() => {
    if (!isLocked || !lockUntil) return;

    const tick = () => {
      const remaining = Math.ceil((lockUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setIsLocked(false);
        setIsLockModalOpen(false);
        setLockUntil(null);
        setTimeLeft(900);
        setErrorMessage("");
        const lockKey = getLockoutKey(email);
        const attemptsKey = getAttemptsKey(email);
        if (lockKey) sessionStorage.removeItem(lockKey);
        if (attemptsKey) sessionStorage.removeItem(attemptsKey);
      } else {
        setTimeLeft(remaining);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [isLocked, lockUntil, email, getLockoutKey, getAttemptsKey]);

  // Handle identifier input change - instant switching
  const handleIdentifierChange = (value: string) => {
    setEmail(value);
    setPendingVerificationEmail(null);
    checkAndApplyLockState(value);
  };

  // Handle remember device toggle
  const handleRememberToggle = (checked: boolean) => {
    setRememberDevice(checked);
    if (!checked) {
      localStorage.removeItem("remembered_identifier");
    }
  };

  // Handle Login Logic with real backend API
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || isLoading || isSuccess || isSuspended) return;

    setIsLoading(true);
    setErrorMessage("");
    setPendingVerificationEmail(null);

    try {
      const res = await loginUser({ identifier: email, password });

      // Save token and user details
      localStorage.setItem("token", res.token);
      localStorage.setItem("user", JSON.stringify(res.user));

      // Handle Remember this device
      if (rememberDevice && email.trim()) {
        localStorage.setItem("remembered_identifier", email.trim());
      } else {
        localStorage.removeItem("remembered_identifier");
      }

      // Clear failed attempts for this identifier
      const attemptsKey = getAttemptsKey(email);
      if (attemptsKey) {
        sessionStorage.removeItem(attemptsKey);
      }

      const redirectByRole = (role: string) => {
        const normalizedRole = role.toUpperCase();
        if (normalizedRole === "ADMIN" || normalizedRole === "SUPER_ADMIN") {
          navigate("/admin/dashboard");
        } else if (normalizedRole === "GUARD") {
          navigate("/guard");
        } else {
          navigate("/StudentHome");
        }
      };

      setIsSuccess(true);

      setTimeout(() => {
        redirectByRole(res.user.role);
      }, 1500);
    } catch (err: any) {
      const status = err.response?.data?.status;
      const backendMessage = err.response?.data?.message;
      const serverLockUntil = err.response?.data?.lockUntil;
      const serverRemainingSeconds = err.response?.data?.remainingSeconds;
      const serverRemainingAttempts = err.response?.data?.remainingAttempts;
      const isLockedResponse = status === "Locked" || err.response?.status === 423;

      if (status === "Suspended") {
        const suspEmail = err.response?.data?.email || (email.includes("@") ? email.trim() : "");
        if (suspEmail) {
          sessionStorage.setItem("suspended_email", suspEmail);
        }
        setIsSuspended(true);
      } else if (status === "PendingActivation") {
        setErrorMessage(
          backendMessage ||
            "This account is pending activation. An invitation email was sent with a link valid for 3 days. Please check your inbox."
        );
      } else if (status === "PendingVerification") {
        const pEmail = err.response?.data?.email || email;
        setPendingVerificationEmail(pEmail);
        setErrorMessage("Account email is pending verification. Please verify the code sent to your email.");
      } else if (isLockedResponse) {
        const lockUntilTime = serverLockUntil || (Date.now() + 15 * 60 * 1000);
        const lockKey = getLockoutKey(email);
        if (lockKey) {
          sessionStorage.setItem(lockKey, lockUntilTime.toString());
        }
        setIsLocked(true);
        setIsLockModalOpen(true);
        setLockUntil(lockUntilTime);
        setTimeLeft(serverRemainingSeconds || 900);
        setErrorMessage(
          backendMessage ||
            "Too many failed login attempts for this account. Account locked for 15 minutes."
        );
      } else {
        const attemptsKey = getAttemptsKey(email);
        const currentCount = parseInt(
          (attemptsKey && sessionStorage.getItem(attemptsKey)) || "0",
          10
        );
        const newCount = serverRemainingAttempts !== undefined ? (5 - serverRemainingAttempts) : (currentCount + 1);

        if (newCount >= 5) {
          const lockUntilTime = Date.now() + 15 * 60 * 1000;
          const lockKey = getLockoutKey(email);
          if (lockKey) {
            sessionStorage.setItem(lockKey, lockUntilTime.toString());
          }
          if (attemptsKey) {
            sessionStorage.removeItem(attemptsKey);
          }
          setIsLocked(true);
          setIsLockModalOpen(true);
          setLockUntil(lockUntilTime);
          setTimeLeft(900);
          setErrorMessage(
            "Too many failed login attempts for this account. Account locked for 15 minutes."
          );
        } else {
          if (attemptsKey) {
            sessionStorage.setItem(attemptsKey, newCount.toString());
          }
          const remaining = serverRemainingAttempts !== undefined ? serverRemainingAttempts : (5 - newCount);
          setErrorMessage(
            backendMessage ||
              `Invalid email/school ID or password. (${remaining} attempt${remaining === 1 ? "" : "s"} remaining before 15-minute account lockout)`
          );
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinue = () => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        const u = JSON.parse(savedUser);
        const r = u.role?.toUpperCase();
        if (r === "ADMIN" || r === "SUPER_ADMIN") return navigate("/admin/dashboard");
        if (r === "GUARD") return navigate("/guard");
      } catch (e) {}
    }
    navigate("/StudentHome");
  };

  const handleAppeal = () => {
    const suspEmail = sessionStorage.getItem("suspended_email") || (email.includes("@") ? email.trim() : "");
    navigate("/appeal", { state: { email: suspEmail } });
  };

  return (
    <div className="relative flex min-h-screen w-full font-sans">
      {/* Left Panel */}
      <div className="relative hidden min-h-screen w-1/2 flex-col justify-between overflow-hidden bg-linear-to-b from-[#b0c4de] via-[#4a80e2] to-[#2563eb] p-12 text-white md:flex">
        <div />
        <div className="flex items-center justify-center gap-6">
          <img
            src={logo}
            alt="SmartPark Logo"
            className="h-64 w-auto shrink-0 object-contain md:h-80 lg:h-112"
          />
        </div>
        <div className="z-10 flex items-center gap-3">
          <div className="flex -space-x-2 overflow-hidden">
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="relative flex w-full flex-col justify-center bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans px-8 py-12 md:w-1/2 md:px-16 lg:px-24 transition-colors">
        
        {/* Dark Mode Toggle Button */}
        <button
          type="button"
          onClick={() => setIsDarkMode(!isDarkMode)}
          title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="absolute top-5 right-5 z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 backdrop-blur-xs transition-colors shadow-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Toggle theme"
        >
          {isDarkMode ? (
            <Sun className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 text-slate-600 shrink-0" />
          )}
        </button>

        <div className="text-center">
          <h2 className="font-poppins text-3xl font-extrabold text-slate-900 dark:text-white">Log In</h2>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Enter your credentials to manage your parking access.
          </p>

          <form className="mt-6 flex flex-col gap-6" onSubmit={handleLogin}>
            
            <div className="flex flex-col gap-1.5 text-left">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Email Address or School ID<span className="text-[#EF4444]">*</span>
              </Label>
              <Input
                type="text"
                id="email"
                placeholder="juandelacruz@gmail.com or 24-1478"
                value={email}
                onChange={(e) => handleIdentifierChange(e.target.value)}
                className="h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs shadow-xs focus-visible:ring-[#0053CC] transition-colors"
                required
                disabled={isLoading}
              />
            </div>

            <div className="flex flex-col gap-1.5 text-left">
              <Label htmlFor="password" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Password<span className="text-[#EF4444]">*</span>
              </Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs shadow-xs focus-visible:ring-[#0053CC] transition-colors"
                  required
                  disabled={isLocked || isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 focus:outline-none cursor-pointer"
                  disabled={isLocked || isLoading}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMessage && !isSuspended && (
              <div className="space-y-1 text-left">
                <p className="text-xs font-medium text-[#EF4444]">
                  {errorMessage}
                </p>
                {pendingVerificationEmail && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate("/register", {
                        state: { email: pendingVerificationEmail, step: "verify" },
                      })
                    }
                    className="text-xs font-bold text-[#0053CC] dark:text-blue-400 hover:underline cursor-pointer block mt-1"
                  >
                    Click here to enter your 6-digit verification code &rarr;
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember"
                  className="data-[state=checked]:bg-[#0053CC] border-slate-300 dark:border-slate-700"
                  checked={rememberDevice}
                  onCheckedChange={(val) => handleRememberToggle(val === true)}
                  disabled={isLoading}
                />
                <Label htmlFor="remember" className="cursor-pointer text-xs font-normal text-slate-700 dark:text-slate-300">
                  Remember this device
                </Label>
              </div>
              <Link to="/forgot-password" className="font-medium text-[#0053CC] dark:text-blue-400 hover:underline">
                Forgot Password?
              </Link>
            </div>

            <Button
              type="submit"
              disabled={isLocked || isLoading}
              className="mt-2 w-full bg-[#0053CC] py-5 text-sm font-semibold text-white hover:bg-[#0053CC]/90 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isLocked
                ? `Locked (${formatTime(timeLeft)})`
                : isLoading
                  ? "Signing In..."
                  : "Sign In"}
            </Button>
          </form>

          <p className="mt-6 text-sm text-slate-700 dark:text-slate-300">
            New user?{" "}
            <Link to="/register" className="font-semibold text-[#0053CC] dark:text-blue-400 hover:underline">
              Register your vehicle
            </Link>
          </p>
          <p className="mt-4 text-xs text-[#9E9E9E] dark:text-slate-500">
            By logging in, you agree to SmartPark&apos;s{" "}
            <Link to="/terms-and-conditions" className="underline hover:text-slate-700 dark:hover:text-slate-300 transition-colors">
              Terms & Conditions
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Modals */}
      {isSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 text-center shadow-2xl transition-all animate-in fade-in zoom-in-95">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[#008080] dark:text-emerald-400">
              <CheckCircle2 className="h-9 w-9 stroke-[1.75]" />
            </div>
            <h3 className="mt-4 font-poppins text-xl font-bold text-slate-900 dark:text-white">
              Log in Successful
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Redirecting to your dashboard...
            </p>
            <Button
              type="button"
              onClick={handleContinue}
              className="mt-6 w-full rounded-xl bg-[#0053CC] py-5 text-xs font-semibold text-white hover:bg-[#0053CC]/90 shadow-sm cursor-pointer"
            >
              Continue
            </Button>
          </div>
        </div>
      )}

      {isLockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 text-center shadow-2xl transition-all animate-in fade-in zoom-in-95">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/50 text-[#EF4444]">
              <Lock className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-poppins text-xl font-bold text-slate-900 dark:text-white">
              Account Locked
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Your account has been temporarily locked due to multiple failed login attempts.
            </p>
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/20 p-4">
              <span className="text-[11px] font-medium text-[#EF4444]">
                Time remaining
              </span>
              <div className="mt-1 flex items-center gap-1.5 text-[#EF4444]">
                <Clock className="h-5 w-5" />
                <span className="font-poppins text-3xl font-bold tracking-tight">
                  {formatTime(timeLeft)}
                </span>
              </div>
              <span className="text-[10px] text-red-400">minutes</span>
            </div>
            <Button
              type="button"
              onClick={() => setIsLockModalOpen(false)}
              variant="outline"
              className="mt-6 w-full rounded-xl border-slate-200 dark:border-slate-800 text-xs font-semibold text-[#0053CC] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Return to Log In
            </Button>
          </div>
        </div>
      )}

      {isSuspended && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 text-center shadow-2xl transition-all animate-in fade-in zoom-in-95">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/50 text-[#EF4444]">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-poppins text-xl font-bold text-slate-900 dark:text-white">
              Account Suspended
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              If you believe this suspension was a mistake, you may submit an appeal for review.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Button
                type="button"
                onClick={handleAppeal}
                className="w-full rounded-xl bg-[#0053CC] py-5 text-xs font-semibold text-white hover:bg-[#0053CC]/90 shadow-xs cursor-pointer"
              >
                Submit Appeal
              </Button>
              <Button
                type="button"
                onClick={() => navigate("/terms-and-conditions")}
                variant="outline"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-[#0053CC] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Terms & Conditions
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;