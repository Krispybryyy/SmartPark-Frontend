import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2, AlertCircle, RefreshCw, Mail, Sun, Moon } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import logo from "@/assets/smartpark-logo.svg";
import { registerUser, verifyEmail, resendVerificationOtp } from "../api/authApi";

// Zod Validation Schema
const registerSchema = z
  .object({
    firstName: z
      .string()
      .min(2, "First Name must be at least 2 characters."),
    lastName: z
      .string()
      .min(2, "Last Name must be at least 2 characters."),
    email: z
      .string()
      .email("Invalid email address format."),
    schoolId: z
      .string()
      .trim()
      .min(1, "Student / Employee ID is required.")
      .regex(/^(\d{2}-\d{4}|[A-Za-z]{2}-\d{7})$/, {
        message: "ID format must be XX-XXXX (e.g. 24-1474) or AA-XXXXXXX (e.g. AB-1234567).",
      }),
    phone: z
      .string()
      .optional()
      .refine((val) => !val || (val.length === 10 && val.startsWith("9")), {
        message: "Must be a 10-digit Philippine number starting with 9.",
      }),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter (A-Z).")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter (a-z).")
      .regex(/[0-9]/, "Password must contain at least one number (0-9)."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    declaration: z.boolean().refine((val) => val === true, {
      message: "Please confirm that the information provided is correct.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match. Please re-enter.",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { email?: string; step?: "form" | "verify" } | null;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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

  // Status & Feedback States
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  // Step 2 OTP Verification States
  const [step, setStep] = useState<"form" | "verify">(() => locationState?.step || "form");
  const [registeredEmail, setRegisteredEmail] = useState(() => locationState?.email || "");
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const [otpError, setOtpError] = useState("");
  const [resendTimer, setResendTimer] = useState(60);
  const [isResendActive, setIsResendActive] = useState(() => !!(locationState?.step === "verify"));
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Countdown effect for resend timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isResendActive && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    } else if (resendTimer === 0) {
      setIsResendActive(false);
    }
    return () => clearInterval(interval);
  }, [isResendActive, resendTimer]);

  // React Hook Form Setup
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur", // Nagvavalidate agad kapag lumabas ng field o nag-submit
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      schoolId: "",
      phone: "",
      password: "",
      confirmPassword: "",
      declaration: false,
    },
  });

  // Watch field values for custom formatting
  const watchFirstName = watch("firstName");
  const watchLastName = watch("lastName");
  const watchSchoolId = watch("schoolId");
  const watchPhone = watch("phone");
  const watchDeclaration = watch("declaration");

  // Helper function to format names (capitalize first letter & remove numbers/symbols)
  const formatName = (value: string) => {
    const cleaned = value.replace(/[^a-zA-ZñÑÀ-ÿ\s'-]/g, "");
    return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
  };

  // Keyboard lock: strictly prevent typing numbers (0-9) and forbidden characters into name fields
  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    if (
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      e.key.length === 1 &&
      !/^[a-zA-ZñÑÀ-ÿ\s'-]$/.test(e.key)
    ) {
      e.preventDefault();
    }
  };

  const handleRegister = async (data: RegisterFormData) => {
    setApiError("");
    setIsLoading(true);

    try {
      await registerUser({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        schoolId: data.schoolId,
        phone: data.phone?.trim() ? `0${data.phone.trim()}` : undefined,
        password: data.password,
        declaration: data.declaration,
      });

      setRegisteredEmail(data.email);
      setStep("verify");
      setResendTimer(60);
      setIsResendActive(true);
    } catch (err: any) {
      const message =
        err.response?.data?.message ||
        "Registration failed. Please verify your details and try again.";
      setApiError(message);
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Input handlers
  const handleOtpChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (otpError) setOtpError("");

    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyEmail = async () => {
    const code = otp.join("");
    if (code.length < 6) {
      setOtpError("Please enter the complete 6-digit verification code.");
      return;
    }
    setOtpError("");
    setIsLoading(true);

    try {
      await verifyEmail({ email: registeredEmail, otp: code });
      setIsSuccess(true);
    } catch (err: any) {
      setOtpError(err.response?.data?.message || "Invalid or expired verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (isResendActive) return;
    setIsResendActive(true);
    setResendTimer(60);
    setOtpError("");
    setOtp(Array(6).fill(""));

    try {
      await resendVerificationOtp({ email: registeredEmail });
    } catch (err: any) {
      setOtpError(err.response?.data?.message || "Failed to resend verification code.");
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-white dark:bg-slate-950 font-sans transition-colors">
      {/* Left Side: Registration Form / OTP Step */}
      <div className="relative flex w-full flex-col justify-center bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-8 py-6 md:w-1/2 md:px-16 lg:px-20 transition-colors">
        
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
        
        {step === "form" ? (
          <>
            {/* Header */}
            <div className="text-center">
              <h1 className="font-poppins text-3xl font-extrabold text-slate-900 dark:text-white">
                Register
              </h1>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Enter your credentials to manage your parking access.
              </p>
            </div>

            {/* Global API Error Notification */}
            {apiError && (
              <div className="mt-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-3 text-center text-xs font-medium text-[#EF4444]">
                {apiError}
              </div>
            )}

            {/* Form Inputs */}
            <form className="mt-6 flex flex-col gap-3.5" onSubmit={handleSubmit(handleRegister)}>
          {/* First Name & Last Name (Side by Side) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="firstName"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                First Name<span className="text-[#EF4444]">*</span>
              </Label>
              <Input
                id="firstName"
                placeholder="Enter your first name"
                value={watchFirstName}
                {...register("firstName")}
                onKeyDown={handleNameKeyDown}
                onChange={(e) =>
                  setValue("firstName", formatName(e.target.value), {
                    shouldValidate: true,
                  })
                }
                className={`h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs shadow-xs transition-colors ${
                  errors.firstName ? "border-red-500 bg-red-50/20 focus-visible:ring-red-500" : "focus-visible:ring-[#0053CC]"
                }`}
                disabled={isLoading || isSuccess}
              />
              {errors.firstName && (
                <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                  <AlertCircle className="h-3 w-3 shrink-0" /> {errors.firstName.message}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <Label
                htmlFor="lastName"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Last Name<span className="text-[#EF4444]">*</span>
              </Label>
              <Input
                id="lastName"
                placeholder="Enter your last name"
                value={watchLastName}
                {...register("lastName")}
                onKeyDown={handleNameKeyDown}
                onChange={(e) =>
                  setValue("lastName", formatName(e.target.value), {
                    shouldValidate: true,
                  })
                }
                className={`h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs shadow-xs transition-colors ${
                  errors.lastName ? "border-red-500 bg-red-50/20 focus-visible:ring-red-500" : "focus-visible:ring-[#0053CC]"
                }`}
                disabled={isLoading || isSuccess}
              />
              {errors.lastName && (
                <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                  <AlertCircle className="h-3 w-3 shrink-0" /> {errors.lastName.message}
                </span>
              )}
            </div>
          </div>

          {/* Email Address */}
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="email"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Email Address<span className="text-[#EF4444]">*</span>
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="Enter your Gmail address"
              {...register("email")}
              className={`h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs shadow-xs transition-colors ${
                errors.email ? "border-red-500 bg-red-50/20 focus-visible:ring-red-500" : "focus-visible:ring-[#0053CC]"
              }`}
              disabled={isLoading || isSuccess}
            />
            {errors.email && (
              <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                <AlertCircle className="h-3 w-3 shrink-0" /> {errors.email.message}
              </span>
            )}
          </div>

          {/* Student / Employee ID */}
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="schoolId"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Student / Employee ID<span className="text-[#EF4444]">*</span>
            </Label>
            <Input
              id="schoolId"
              placeholder="24-1474 or AV-1234567"
              value={watchSchoolId}
              {...register("schoolId")}
              onChange={(e) => {
                setValue("schoolId", e.target.value, { shouldValidate: true });
              }}
              className={`h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs shadow-xs transition-colors ${
                errors.schoolId ? "border-red-500 bg-red-50/20 focus-visible:ring-red-500" : "focus-visible:ring-[#0053CC]"
              }`}
              disabled={isLoading || isSuccess}
            />
            {errors.schoolId && (
              <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                <AlertCircle className="h-3 w-3 shrink-0" /> {errors.schoolId.message}
              </span>
            )}
          </div>

          {/* Phone Number (Optional) */}
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="phone"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Phone Number
              <span className="font-normal text-slate-500 dark:text-slate-400 ml-1">(optional)</span>
            </Label>
            <div className={`flex items-center rounded-xl border bg-slate-50 dark:bg-slate-900 overflow-hidden transition-all ${
              errors.phone 
                ? "border-red-500 bg-red-50/20 focus-within:ring-2 focus-within:ring-red-500" 
                : "border-slate-200 dark:border-slate-800 focus-within:ring-2 focus-within:ring-[#0053CC]"
            }`}>
              <span className="flex items-center justify-center px-3 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 select-none">
                +63
              </span>
              <Input
                id="phone"
                placeholder="9XX XXX XXXX"
                maxLength={16}
                value={watchPhone}
                onChange={(e) => {
                  let val = e.target.value.replace(/\D/g, "");
                  if (val.startsWith("63")) val = val.slice(2);
                  if (val.startsWith("0")) val = val.slice(1);
                  if (val.length > 0 && val[0] !== "9") return;
                  setValue("phone", val.slice(0, 10), { shouldValidate: true });
                }}
                className="border-0 shadow-none focus-visible:ring-0 text-xs h-10 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                disabled={isLoading || isSuccess}
              />
            </div>
            {errors.phone && (
              <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                <AlertCircle className="h-3 w-3 shrink-0" /> {errors.phone.message}
              </span>
            )}
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="password"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Password<span className="text-[#EF4444]">*</span>
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a strong password (min 8 chars)"
                {...register("password")}
                className={`h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-10 text-xs shadow-xs transition-colors ${
                  errors.password ? "border-red-500 bg-red-50/20 focus-visible:ring-red-500" : "focus-visible:ring-[#0053CC]"
                }`}
                disabled={isLoading || isSuccess}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
                disabled={isLoading || isSuccess}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                <AlertCircle className="h-3 w-3 shrink-0" /> {errors.password.message}
              </span>
            )}
          </div>

          {/* Confirm Password */}
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="confirmPassword"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Confirm Password<span className="text-[#EF4444]">*</span>
            </Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Repeat your password"
                {...register("confirmPassword")}
                className={`h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-10 text-xs shadow-xs transition-colors ${
                  errors.confirmPassword ? "border-red-500 bg-red-50/20 focus-visible:ring-red-500" : "focus-visible:ring-[#0053CC]"
                }`}
                disabled={isLoading || isSuccess}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
                disabled={isLoading || isSuccess}
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                <AlertCircle className="h-3 w-3 shrink-0" /> {errors.confirmPassword.message}
              </span>
            )}
          </div>

          {/* Checkbox Declaration */}
          <div className="mt-1 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Checkbox
                id="declaration"
                checked={watchDeclaration}
                onCheckedChange={(checked) =>
                  setValue("declaration", checked === true, {
                    shouldValidate: true,
                  })
                }
                className="data-[state=checked]:bg-[#0053CC] border-slate-300 dark:border-slate-700"
                disabled={isLoading || isSuccess}
              />
              <Label
                htmlFor="declaration"
                className="cursor-pointer text-[11px] font-normal text-slate-600 dark:text-slate-300"
              >
                I confirm that the information provided is correct.
              </Label>
            </div>
            {errors.declaration && (
              <span className="text-[10px] text-red-500 font-medium flex items-center gap-1 mt-0.5">
                <AlertCircle className="h-3 w-3 shrink-0" /> {errors.declaration.message}
              </span>
            )}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isLoading || isSuccess}
            className="mt-2 h-10 w-full rounded-xl bg-[#0053CC] text-xs font-semibold text-white shadow-md hover:bg-[#0053CC]/90 disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? "Creating Account..." : "Register"}
          </Button>

          {/* Already have an account link */}
          <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-semibold text-[#0053CC] dark:text-blue-400 hover:underline"
            >
              Log In.
            </Link>
          </p>

          <p className="text-center text-[10px] text-slate-400 dark:text-slate-500">
            By registering, you agree to SmartPark's{" "}
            <Link to="/terms-and-conditions" className="underline hover:text-slate-700 dark:hover:text-slate-300 transition-colors">
              Terms & Conditions
            </Link>
          </p>
        </form>
          </>
        ) : (
          /* Step 2: OTP Email Verification */
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0053CC] dark:text-blue-400">
                <Mail className="h-7 w-7" />
              </div>
              <h2 className="font-poppins text-2xl font-bold text-slate-900 dark:text-white">
                Verify Your Email
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                We've sent a 6-digit verification code to <span className="font-bold text-slate-800 dark:text-slate-200">{registeredEmail}</span>. Enter the code below to activate your account.
              </p>
            </div>

            {otpError && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-3 text-center text-xs font-medium text-[#EF4444]">
                {otpError}
              </div>
            )}

            {/* 6 Digit OTP Inputs */}
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3 w-full max-w-[350px] mx-auto my-4">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => { otpInputRefs.current[index] = el; }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="h-11 sm:h-14 w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 text-center font-poppins text-lg sm:text-xl font-bold text-slate-900 dark:text-white focus:border-[#0053CC] focus:outline-none focus:ring-2 focus:ring-[#0053CC]/20 bg-slate-50 dark:bg-slate-900 transition-colors"
                  disabled={isLoading}
                />
              ))}
            </div>

            {/* Resend Code Section */}
            <div className="text-center text-xs text-slate-500 dark:text-slate-400">
              {isResendActive ? (
                <p>Resend code in <span className="font-semibold text-[#0053CC] dark:text-blue-400">{resendTimer}s</span></p>
              ) : (
                <button
                  type="button"
                  onClick={handleResendCode}
                  className="inline-flex items-center gap-1 font-semibold text-[#0053CC] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Resend Verification Code
                </button>
              )}
            </div>

            {/* Verify Button */}
            <Button
              type="button"
              onClick={handleVerifyEmail}
              disabled={isLoading || otp.some((d) => !d)}
              className="w-full h-12 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? "Verifying..." : "Verify Email & Activate"}
            </Button>
          </div>
        )}
      </div>

      {/* Right Side: Blue Gradient Banner */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-linear-to-b from-[#d0e1ff] via-[#4a82f6] to-[#1d58d8] p-10 text-white md:flex">
        <div />
        <div className="flex flex-col items-center justify-center gap-4 text-center">
          <img
            src={logo}
            alt="SmartPark Logo"
            className="h-64 w-auto shrink-0 object-contain md:h-80 lg:h-112"
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2 overflow-hidden">
              <div className="inline-block h-8 w-8 rounded-full border-2 border-white bg-slate-100" />
              <div className="inline-block h-8 w-8 rounded-full border-2 border-white bg-slate-200" />
              <div className="inline-block h-8 w-8 rounded-full border-2 border-white bg-slate-300" />
            </div>
            <span className="text-xs font-bold text-white">+ 100 users</span>
          </div>
        </div>
      </div>

      {/* SUCCESS MODAL OVERLAY */}
      {isSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 text-center shadow-2xl transition-all animate-in fade-in zoom-in-95">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[#008080] dark:text-emerald-400">
              <CheckCircle2 className="h-9 w-9 stroke-[1.75]" />
            </div>

            <h3 className="mt-4 font-poppins text-xl font-bold text-slate-900 dark:text-white">
              Account Created!
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Welcome to QCU SmartPark. Redirecting to your login page...
            </p>

            <Button
              type="button"
              onClick={() => navigate("/Login")}
              className="mt-6 w-full rounded-xl bg-[#0053CC] py-5 text-xs font-semibold text-white hover:bg-[#0053CC]/90 shadow-sm cursor-pointer"
            >
              Continue to Login
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Register;
