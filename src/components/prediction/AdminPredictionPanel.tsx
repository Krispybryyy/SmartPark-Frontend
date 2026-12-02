import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  Sparkles,
  Loader2,
  RefreshCw,
  Database,
  Cpu,
  AlertTriangle,
  ShieldCheck,
  GitCompare,
  Info,
} from "lucide-react";
import {
  getAdminParkingPrediction,
  parsePredictionApiError,
  type AdminPredictionData,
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

function formatOptionalMean(val: number | null): string {
  if (val === null || Number.isNaN(val)) return "Insufficient data";
  return `${val} vehicles`;
}

export function AdminPredictionPanel() {
  const navigate = useNavigate();

  const initialTarget = useMemo(() => getDefaultManilaTarget(), []);
  const minDateKey = useMemo(() => getManilaNowParts().dateKey, []);
  const maxDateKey = useMemo(() => addManilaCalendarMonths(new Date(), 1).dateKey, []);

  const [targetDate, setTargetDate] = useState<string>(initialTarget.date);
  const [targetTime, setTargetTime] = useState<string>(initialTarget.time);
  const [vehicleType, setVehicleType] = useState<VehicleCategoryFilter>("ALL");

  const [prediction, setPrediction] = useState<AdminPredictionData | null>(null);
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
      const res = await getAdminParkingPrediction(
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
          message: res.message || "Unable to compute administrative parking forecast.",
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
    <div
      id="forecast-section"
      className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-8 shadow-xs space-y-6 transition-colors"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-poppins text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Predictive Parking Analytics & Source Diagnostics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Forecast future occupancy for San Bartolome Campus using blended actual gate logs and simulated academic baselines.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full border border-blue-200 dark:border-blue-900/70 bg-blue-50 dark:bg-blue-950/50 px-3 py-1 text-[11px] font-semibold text-[#0053CC] dark:text-blue-300 shrink-0">
          <Clock className="h-3.5 w-3.5" />
          <span>{MANILA_TIMEZONE_LABEL}</span>
        </span>
      </div>

      {/* Controls Form */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4 space-y-1.5">
            <label
              htmlFor="admin-forecast-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Target Forecast Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="admin-forecast-date"
                type="date"
                min={minDateKey}
                max={maxDateKey}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white pl-9 pr-3 text-xs font-medium focus:outline-none focus:border-[#0053CC] focus:ring-2 focus:ring-[#0053CC]/15"
              />
            </div>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label
              htmlFor="admin-forecast-time"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Target Time (Manila)
            </label>
            <div className="relative">
              <Clock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="admin-forecast-time"
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white pl-9 pr-3 text-xs font-medium focus:outline-none focus:border-[#0053CC] focus:ring-2 focus:ring-[#0053CC]/15"
              />
            </div>
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Vehicle Category Filter
            </span>
            <div
              role="group"
              aria-label="Filter prediction by vehicle category"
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

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Forecast window: <span className="font-semibold">{formatManilaDateLabel(minDateKey)}</span> –{" "}
            <span className="font-semibold">{formatManilaDateLabel(maxDateKey)}</span> ({MANILA_TIMEZONE_LABEL})
          </p>

          <div className="flex items-center gap-3">
            {isDirty && !isLoading && (
              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                Parameters modified — click Update Forecast
              </span>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0053CC] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed w-full sm:w-auto"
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

      {/* State 1: Initial */}
      {!isLoading && !error && !prediction && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 p-8 text-center space-y-2">
          <p className="font-poppins text-sm font-bold text-slate-800 dark:text-white">
            No Forecast Generated Yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
            Ready to evaluate{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatManilaDateLabel(targetDate)} at {formatManilaTime12h(targetTime)}
            </span>{" "}
            ({MANILA_TIMEZONE_LABEL}). Click{" "}
            <span className="font-semibold text-[#0053CC] dark:text-blue-400">
              Generate Forecast
            </span>{" "}
            to load blended predictions, source weights, and data-quality diagnostics.
          </p>
        </div>
      )}

      {/* State 2: Loading */}
      {isLoading && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-10 flex flex-col items-center justify-center text-center space-y-3"
        >
          <Loader2 className="h-8 w-8 text-[#0053CC] dark:text-blue-400 animate-spin" />
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Running Predictive Analytics Query...
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Aggregating ACTUAL gate records and SIMULATED academic baselines ({MANILA_TIMEZONE_LABEL})
            </p>
          </div>
        </div>
      )}

      {/* States 4-8: Errors & Insufficient Data */}
      {!isLoading && error && (
        <PredictionErrorAlert
          error={error}
          onRetry={() => void runPrediction()}
          onSignIn={() => navigate("/login")}
        />
      )}

      {/* State 3: Full Admin Prediction Output */}
      {!isLoading && !error && prediction && (
        <div className="space-y-5">
          {/* Top Outcome Banner */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 ${
              DEMAND_LEVEL_STYLES[prediction.demandLevel].cardClass
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <DemandBadge level={prediction.demandLevel} />
                  <ReliabilityBadge level={prediction.reliability.level} />
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/85 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-700 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <VehicleCategoryIcon category={prediction.scoped.category} className="h-3 w-3" />
                    <span>Filter: {selectedCategoryLabel}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  {DEMAND_LEVEL_STYLES[prediction.demandLevel].description}
                </p>
              </div>

              <div className="text-left lg:text-right text-[11px] space-y-0.5 shrink-0 text-slate-600 dark:text-slate-300">
                <p className="font-bold text-slate-900 dark:text-white">
                  {prediction.dayOfWeek} • {formatManilaRequestedDateTime(prediction.requestedTime)}
                </p>
                <p>
                  Manila Bucket: <span className="font-semibold">{prediction.predictionBucket}</span> ({prediction.timezone})
                </p>
                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  UTC Instant: {prediction.targetTimestamp}
                </p>
              </div>
            </div>
          </div>

          {/* Primary Scoped KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Predicted Occupancy ({selectedCategoryLabel})
              </p>
              <h3 className="font-poppins text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {prediction.scoped.predictedOccupancy}
                <span className="text-xs font-medium text-slate-400 ml-1.5">vehicles</span>
              </h3>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Predicted Available Spaces
              </p>
              <h3 className="font-poppins text-2xl font-bold text-[#0053CC] dark:text-blue-400 mt-1">
                {prediction.scoped.predictedAvailable}
                <span className="text-xs font-medium text-slate-400 ml-1.5">spaces</span>
              </h3>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configured Dynamic Capacity
              </p>
              <h3 className="font-poppins text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {prediction.scoped.capacity}
                <span className="text-xs font-medium text-slate-400 ml-1.5">slots</span>
              </h3>
            </div>
          </div>

          {/* Utilization Bar & Full Campus Capacity Breakdown */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-4 sm:p-5 space-y-4">
            <UtilizationProgressBar
              utilization={prediction.scoped.utilization}
              demandLevel={prediction.demandLevel}
              label={`${selectedCategoryLabel} Expected Utilization`}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Cars</p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {prediction.predictedOccupancy.car} / {prediction.capacities.car} occupied
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {prediction.predictedAvailable.car} available ({prediction.utilization.car.toFixed(1)}%)
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Motorcycles
                </p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {prediction.predictedOccupancy.motorcycle} / {prediction.capacities.motorcycle} occupied
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {prediction.predictedAvailable.motorcycle} available (
                  {prediction.utilization.motorcycle.toFixed(1)}%)
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Campus Total
                </p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {prediction.predictedOccupancy.total} / {prediction.capacities.total} occupied
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {prediction.predictedAvailable.total} available ({prediction.utilization.total.toFixed(1)}%)
                </p>
              </div>
            </div>
          </div>

          {/* ACTUAL vs. SIMULATED Source Transparency */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h3 className="font-poppins text-sm font-bold text-slate-900 dark:text-white">
                Source Transparency: Actual Gate Data vs. Simulated Baseline
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Source contribution weighting
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ACTUAL Telemetry Card */}
              <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                      <Database className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        ACTUAL Source
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Reconstructed Gate Logs
                      </h4>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                    Weight: {Math.round(prediction.dataSources.actual.contribution * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-emerald-100 dark:border-emerald-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Actual Samples</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.actual.sampleCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-emerald-100 dark:border-emerald-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Distinct Dates</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.actual.distinctDates}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-emerald-100 dark:border-emerald-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Weighted Mean (Cars)</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.actual.weightedMeanCars !== null
                        ? prediction.dataSources.actual.weightedMeanCars
                        : "No samples"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-emerald-100 dark:border-emerald-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Weighted Mean (Motorcycles)
                    </p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.actual.weightedMeanMotorcycles !== null
                        ? prediction.dataSources.actual.weightedMeanMotorcycles
                        : "No samples"}
                    </p>
                  </div>
                </div>
              </div>

              {/* SIMULATED Baseline Card */}
              <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                      <Cpu className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        SIMULATED Source
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Modeled Academic Baseline
                      </h4>
                    </div>
                  </div>
                  <span className="rounded-full bg-indigo-100 dark:bg-indigo-900/60 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                    Weight: {Math.round(prediction.dataSources.simulated.contribution * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-indigo-100 dark:border-indigo-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Simulated Samples</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.simulated.sampleCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-indigo-100 dark:border-indigo-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Distinct Dates</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.simulated.distinctDates}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-indigo-100 dark:border-indigo-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Weighted Mean (Cars)</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.simulated.weightedMeanCars !== null
                        ? prediction.dataSources.simulated.weightedMeanCars
                        : "No samples"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 p-2.5 border border-indigo-100 dark:border-indigo-900/40">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Weighted Mean (Motorcycles)
                    </p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {prediction.dataSources.simulated.weightedMeanMotorcycles !== null
                        ? prediction.dataSources.simulated.weightedMeanMotorcycles
                        : "No samples"}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-indigo-800/80 dark:text-indigo-200/80 leading-relaxed">
                  Note: Simulated records represent modeled academic scheduling assumptions rather than verified QCU attendance or physical gate/sensor telemetry.
                </p>
              </div>
            </div>
          </div>

          {/* Historical Comparisons */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-[#0053CC] dark:text-blue-400" />
              <h3 className="font-poppins text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Historical Actual vs. Simulated Mean Comparison
              </h3>
            </div>

            {!prediction.comparisons.historicalComparisonAvailable ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                Insufficient historical data for comparison.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    Actual Historical Gate Mean
                  </p>
                  {prediction.comparisons.actualMean ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-700 dark:text-slate-200 font-medium">
                      <span>Cars: {formatOptionalMean(prediction.comparisons.actualMean.car)}</span>
                      <span>Motorcycles: {formatOptionalMean(prediction.comparisons.actualMean.motorcycle)}</span>
                      <span className="font-bold">Total: {prediction.comparisons.actualMean.total}</span>
                    </div>
                  ) : (
                    <p className="text-slate-500 dark:text-slate-400 italic">
                      Actual historical comparison is unavailable for this weekday and hour because there is not enough comparable historical data.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    Simulated Baseline Mean
                  </p>
                  {prediction.comparisons.simulatedMean ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-700 dark:text-slate-200 font-medium">
                      <span>Cars: {formatOptionalMean(prediction.comparisons.simulatedMean.car)}</span>
                      <span>Motorcycles: {formatOptionalMean(prediction.comparisons.simulatedMean.motorcycle)}</span>
                      <span className="font-bold">Total: {prediction.comparisons.simulatedMean.total}</span>
                    </div>
                  ) : (
                    <p className="text-slate-500 dark:text-slate-400 italic">
                      Insufficient simulated baseline data for this hour.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Qualitative Reliability & Data-Quality Diagnostics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Reliability */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#0053CC] dark:text-blue-400" />
                  <h4 className="font-poppins text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Qualitative Reliability Assessment
                  </h4>
                </div>
                <ReliabilityBadge level={prediction.reliability.level} />
              </div>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {prediction.reliability.explanations.map((exp, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {exp}
                  </li>
                ))}
              </ul>
            </div>

            {/* Data Quality & Ceiling Effect */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      prediction.dataQuality.warnings.length > 0
                        ? "text-amber-500"
                        : "text-slate-400"
                    }`}
                  />
                  <h4 className="font-poppins text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Data Quality & Ceiling Diagnostics
                  </h4>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Capped Car Samples: {prediction.dataQuality.simulatedCarCapacityCappedSamples} /{" "}
                  {prediction.dataQuality.totalSimulatedSamplesEvaluated}
                </span>
              </div>

              {prediction.dataQuality.warnings.length > 0 ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                  {prediction.dataQuality.warnings.map((warning, idx) => (
                    <p key={idx} className="font-medium leading-relaxed">
                      {warning}
                    </p>
                  ))}
                  <p className="text-[11px] opacity-90">
                    Repeated capacity-capped simulated samples can constrain the upper tail of the modeled car occupancy distribution.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No capacity ceiling warnings detected across evaluated simulated samples for this slot.
                </p>
              )}
            </div>
          </div>

          {/* Model Limitations */}
          {prediction.limitations.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-4 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5" />
                <span>Model Limitations</span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                {prediction.limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
