import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  Sparkles,
  Loader2,
  RefreshCw,
  Info,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import {
  getStudentParkingPrediction,
  parsePredictionApiError,
  type StudentPredictionData,
  type VehicleCategoryFilter,
  type ParsedPredictionError,
} from "@/api/predictionApi";
import {
  MANILA_TIMEZONE_LABEL,
  getDefaultManilaTarget,
  getManilaNowParts,
  addManilaCalendarMonths,
  validateManilaTarget,
  formatManilaDateLabel,
  formatManilaRequestedDateTime,
  formatManilaTime12h,
} from "@/lib/manilaTime";
import {
  VEHICLE_CATEGORY_OPTIONS,
  DEMAND_LEVEL_STYLES,
} from "./predictionStyles";
import {
  VehicleCategoryIcon,
  DemandBadge,
  ReliabilityBadge,
  UtilizationProgressBar,
  PredictionErrorAlert,
} from "./PredictionUI";

export function StudentPredictionPanel() {
  const navigate = useNavigate();

  const initialTarget = useMemo(() => getDefaultManilaTarget(), []);
  const minDateKey = useMemo(() => getManilaNowParts().dateKey, []);
  const maxDateKey = useMemo(() => addManilaCalendarMonths(new Date(), 1).dateKey, []);

  const [targetDate, setTargetDate] = useState<string>(initialTarget.date);
  const [targetTime, setTargetTime] = useState<string>(initialTarget.time);
  const [vehicleType, setVehicleType] = useState<VehicleCategoryFilter>("ALL");

  const [prediction, setPrediction] = useState<StudentPredictionData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<ParsedPredictionError | null>(null);
  const [lastRequestedKey, setLastRequestedKey] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const currentInputKey = `${targetDate}|${targetTime}|${vehicleType}`;
  const isDirty = prediction !== null && lastRequestedKey !== currentInputKey;

  const runPrediction = async () => {
    const check = validateManilaTarget(targetDate, targetTime);
    if (!check.isValid || !check.isoInstant) {
      setPrediction(null);
      setError({
        kind:
          check.errorType === "HORIZON_EXCEEDED"
            ? "HORIZON_EXCEEDED"
            : check.errorType === "PAST_TIME"
            ? "PAST_TIME"
            : "VALIDATION_ERROR",
        message: check.errorMessage || "Please enter a valid future date and time in Asia/Manila.",
      });
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const requestId = ++requestIdRef.current;

    setIsLoading(true);
    setError(null);

    try {
      const res = await getStudentParkingPrediction(
        check.isoInstant,
        vehicleType,
        controller.signal
      );

      if (requestId !== requestIdRef.current) return;

      if (res.success && res.data) {
        setPrediction(res.data);
        setLastRequestedKey(currentInputKey);
      } else {
        setPrediction(null);
        setError({
          kind: "SERVER_ERROR",
          message: res.message || "Unable to compute parking forecast for the selected slot.",
        });
      }
    } catch (err: unknown) {
      if (requestId !== requestIdRef.current) return;
      const parsed = parsePredictionApiError(err);
      if (parsed.kind === "CANCELLED") return;
      setPrediction(null);
      setError(parsed);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runPrediction();
  };

  const selectedCategoryLabel =
    VEHICLE_CATEGORY_OPTIONS.find((opt) => opt.value === (prediction?.scoped.category ?? vehicleType))
      ?.label ?? "All Vehicles";

  return (
    <section
      aria-labelledby="student-forecast-heading"
      className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7 shadow-xs space-y-5 transition-colors duration-300"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0053CC] dark:text-blue-400 shrink-0" />
            <h2
              id="student-forecast-heading"
              className="font-poppins text-sm sm:text-base font-bold text-slate-900 dark:text-white"
            >
              Predictive Parking Forecast
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Plan your San Bartolome Campus arrival up to 1 calendar month ahead.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full border border-blue-200 dark:border-blue-900/70 bg-blue-50 dark:bg-blue-950/50 px-3 py-1 text-[11px] font-semibold text-[#0053CC] dark:text-blue-300">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>{MANILA_TIMEZONE_LABEL}</span>
        </span>
      </div>

      {/* Controls Form */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
          {/* Date Input */}
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="student-forecast-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Target Arrival Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0053CC] dark:text-blue-400" />
              <input
                id="student-forecast-date"
                type="date"
                min={minDateKey}
                max={maxDateKey}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                aria-describedby="student-forecast-horizon-hint"
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#0053CC] focus:ring-2 focus:ring-[#0053CC]/15"
              />
            </div>
          </div>

          {/* Time Input */}
          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="student-forecast-time"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Target Time (Manila)
            </label>
            <div className="relative">
              <Clock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0053CC] dark:text-blue-400" />
              <input
                id="student-forecast-time"
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#0053CC] focus:ring-2 focus:ring-[#0053CC]/15"
              />
            </div>
          </div>

          {/* Vehicle Category Toggle */}
          <div className="sm:col-span-2 lg:col-span-5 space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Vehicle Category
            </span>
            <div
              role="group"
              aria-label="Select vehicle category"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1"
            >
              {VEHICLE_CATEGORY_OPTIONS.map((option) => {
                const active = vehicleType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setVehicleType(option.value)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#0053CC] text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <VehicleCategoryIcon category={option.value} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{option.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <p
            id="student-forecast-horizon-hint"
            className="text-[11px] text-slate-500 dark:text-slate-400"
          >
            Window: <span className="font-semibold">{formatManilaDateLabel(minDateKey)}</span> to{" "}
            <span className="font-semibold">{formatManilaDateLabel(maxDateKey)}</span>
          </p>

          <div className="flex items-center gap-3">
            {isDirty && !isLoading && (
              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                Selection changed — update to refresh
              </span>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0053CC] hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed w-full sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating Forecast...</span>
                </>
              ) : prediction ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{isDirty ? "Update Forecast" : "Refresh Forecast"}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate Forecast</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* State 1: Initial State */}
      {!isLoading && !error && !prediction && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 p-6 sm:p-8 text-center space-y-2">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#0053CC] dark:text-blue-400">
            <Calendar className="h-5 w-5" />
          </div>
          <h3 className="font-poppins text-sm font-bold text-slate-900 dark:text-white">
            Ready to Estimate Parking Availability
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Selected slot:{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatManilaDateLabel(targetDate)} at {formatManilaTime12h(targetTime)}
            </span>{" "}
            ({MANILA_TIMEZONE_LABEL}). Choose your vehicle type and click{" "}
            <span className="font-semibold text-[#0053CC] dark:text-blue-400">
              Generate Forecast
            </span>{" "}
            to view projected campus availability.
          </p>
        </div>
      )}

      {/* State 2: Loading State */}
      {isLoading && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-8 flex flex-col items-center justify-center text-center space-y-3"
        >
          <Loader2 className="h-7 w-7 text-[#0053CC] dark:text-blue-400 animate-spin" />
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Calculating Parking Forecast...
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Analyzing historical patterns for San Bartolome Campus ({MANILA_TIMEZONE_LABEL})
            </p>
          </div>
        </div>
      )}

      {/* States 4–8: Error / Insufficient Data / Horizon / Validation / Auth / Network */}
      {!isLoading && error && (
        <PredictionErrorAlert
          error={error}
          onRetry={() => void runPrediction()}
          onSignIn={() => navigate("/login")}
        />
      )}

      {/* State 3: Successful Prediction */}
      {!isLoading && !error && prediction && (
        <div className="space-y-4">
          {/* Status Summary Header */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
              DEMAND_LEVEL_STYLES[prediction.demandLevel].cardClass
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <DemandBadge level={prediction.demandLevel} />
                  <ReliabilityBadge level={prediction.reliability.level} />
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <VehicleCategoryIcon category={prediction.scoped.category} className="h-3 w-3" />
                    <span>{selectedCategoryLabel}</span>
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 pt-1">
                  {DEMAND_LEVEL_STYLES[prediction.demandLevel].description}
                </p>
              </div>

              <div className="text-left sm:text-right text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 shrink-0">
                <p className="font-bold text-slate-900 dark:text-white">
                  {prediction.dayOfWeek} • {formatManilaRequestedDateTime(prediction.requestedTime)}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Hourly bucket: <span className="font-semibold">{prediction.predictionBucket}</span> ({prediction.timezone})
                </p>
              </div>
            </div>
          </div>

          {/* Core Scoped Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Predicted Occupancy
              </p>
              <p className="font-poppins text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {prediction.scoped.predictedOccupancy}
                <span className="text-xs font-medium text-slate-400 ml-1.5">vehicles</span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Predicted Available Spaces
              </p>
              <p className="font-poppins text-2xl font-extrabold text-[#0053CC] dark:text-blue-400 mt-1">
                {prediction.scoped.predictedAvailable}
                <span className="text-xs font-medium text-slate-400 ml-1.5">spaces</span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {prediction.scoped.category === "ALL"
                  ? "Total Campus Capacity"
                  : `${selectedCategoryLabel} Capacity`}
              </p>
              <p className="font-poppins text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {prediction.scoped.capacity}
                <span className="text-xs font-medium text-slate-400 ml-1.5">slots</span>
              </p>
            </div>
          </div>

          {/* Utilization Progress Bar & Reliability Explanation */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <UtilizationProgressBar
              utilization={prediction.scoped.utilization}
              demandLevel={prediction.demandLevel}
              label={`Estimated ${selectedCategoryLabel} Utilization`}
            />

            {prediction.reliability.explanations.length > 0 && (
              <div className="flex items-start gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <ShieldCheck className="h-4 w-4 text-[#0053CC] dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Forecast Reliability ({prediction.reliability.level}):
                  </span>{" "}
                  {prediction.reliability.explanations.map((exp, idx) => (
                    <p key={idx} className="leading-relaxed">
                      {exp}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Transparency Disclosure & Limitations */}
          <div className="rounded-2xl border border-blue-100 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Info className="h-4 w-4 text-[#0053CC] dark:text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {prediction.disclaimer ||
                  "Predictions are estimates based on historical parking patterns and a simulated academic occupancy baseline. Actual parking availability may differ."}
              </p>
            </div>

            {prediction.limitations && prediction.limitations.length > 0 && (
              <div className="pl-6 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  <span>Important Limitations</span>
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                  {prediction.limitations.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
