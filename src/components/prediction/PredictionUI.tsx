import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  WifiOff,
  Info,
  Car,
  Bike,
  Layers,
  RefreshCw,
} from "lucide-react";
import type {
  DemandLevel,
  ReliabilityLevel,
  VehicleCategoryFilter,
  ParsedPredictionError,
} from "@/api/predictionApi";
import {
  DEMAND_LEVEL_STYLES,
  RELIABILITY_LEVEL_STYLES,
} from "./predictionStyles";

export function VehicleCategoryIcon({
  category,
  className = "h-3.5 w-3.5",
}: {
  category: VehicleCategoryFilter;
  className?: string;
}) {
  if (category === "CAR") return <Car className={className} />;
  if (category === "MOTORCYCLE") return <Bike className={className} />;
  return <Layers className={className} />;
}

export function DemandBadge({ level }: { level: DemandLevel }) {
  const style = DEMAND_LEVEL_STYLES[level];
  const Icon =
    level === "LOW"
      ? CheckCircle2
      : level === "CRITICAL"
      ? XCircle
      : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${style.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{style.label}</span>
    </span>
  );
}

export function ReliabilityBadge({ level }: { level: ReliabilityLevel }) {
  const style = RELIABILITY_LEVEL_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.badgeClass}`}
    >
      <span>{style.label}</span>
    </span>
  );
}

export function UtilizationProgressBar({
  utilization,
  demandLevel,
  label = "Predicted utilization",
}: {
  utilization: number;
  demandLevel: DemandLevel;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, utilization));
  const style = DEMAND_LEVEL_STYLES[demandLevel];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className={`font-bold ${style.textClass}`}>{utilization.toFixed(1)}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${style.barClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function PredictionErrorAlert({
  error,
  onRetry,
  onSignIn,
}: {
  error: ParsedPredictionError;
  onRetry?: () => void;
  onSignIn?: () => void;
}) {
  const isInsufficient = error.kind === "INSUFFICIENT_DATA";
  const isAuth = error.kind === "AUTH_ERROR" || error.kind === "FORBIDDEN";
  const isNetwork = error.kind === "NETWORK_ERROR";
  const isHorizonOrValidation =
    error.kind === "HORIZON_EXCEEDED" ||
    error.kind === "PAST_TIME" ||
    error.kind === "VALIDATION_ERROR";

  const title = isInsufficient
    ? "Insufficient Historical Data"
    : error.kind === "HORIZON_EXCEEDED"
    ? "Forecast Horizon Exceeded"
    : error.kind === "PAST_TIME"
    ? "Invalid Past Target Time"
    : error.kind === "VALIDATION_ERROR"
    ? "Invalid Date or Time Input"
    : error.kind === "AUTH_ERROR"
    ? "Session Authentication Required"
    : error.kind === "FORBIDDEN"
    ? "Access Restricted"
    : isNetwork
    ? "Connection Issue"
    : "Prediction Service Unavailable";

  const containerClass = isInsufficient
    ? "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200"
    : isHorizonOrValidation
    ? "border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200"
    : "border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200";

  const iconClass = isInsufficient
    ? "text-slate-500 dark:text-slate-400"
    : isHorizonOrValidation
    ? "text-amber-600 dark:text-amber-400"
    : "text-rose-600 dark:text-rose-400";

  const Icon = isAuth
    ? ShieldAlert
    : isNetwork
    ? WifiOff
    : isInsufficient
    ? Info
    : AlertTriangle;

  return (
    <div
      role="alert"
      className={`rounded-2xl border p-4 sm:p-5 space-y-2.5 transition-colors ${containerClass}`}
    >
      <div className="flex items-start gap-3">
        <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconClass}`} />
        <div className="space-y-1 min-w-0 flex-1">
          <h4 className="font-poppins text-xs sm:text-sm font-bold">{title}</h4>
          <p className="text-xs leading-relaxed opacity-90">{error.message}</p>
          {isInsufficient && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
              No occupancy estimate is shown because there are no recorded or simulated baseline samples for this weekday and hour. Try selecting another campus hour.
            </p>
          )}
        </div>
      </div>

      {(onRetry || (error.kind === "AUTH_ERROR" && onSignIn)) && (
        <div className="flex flex-wrap items-center gap-2 pl-8">
          {error.kind === "AUTH_ERROR" && onSignIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0053CC] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Sign In Again
            </button>
          )}
          {(isNetwork || error.kind === "SERVER_ERROR") && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 bg-white/80 dark:bg-slate-900/60 px-3 py-1.5 text-xs font-semibold hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
