import { useState, useEffect } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { Header } from "@/components/Header";
import { getStudentParkingOverview } from "@/api/studentApi";
import { StudentPredictionPanel } from "@/components/prediction/StudentPredictionPanel";
import carIcon from "@/assets/car-icon.svg";
import motorIcon from "@/assets/motor-icon.svg";

export default function Parking() {
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  // Live Current Occupancy Data from Database
  const [parkingData, setParkingData] = useState({
    occupied: 0,
    totalCapacity: 0,
    available: 0,
    carsCount: 0,
    carsCapacity: 0,
    carsPercentage: "0%",
    motorcycleCount: 0,
    motorcycleCapacity: 0 as string | number,
    motorcyclePercentage: "0%",
  });
  const [isOverviewLoading, setIsOverviewLoading] = useState(true);
  const [isRefreshingOverview, setIsRefreshingOverview] = useState(false);

  const loadOverview = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setIsRefreshingOverview(true);
      const res = await getStudentParkingOverview();
      if (res.success && res.overview) {
        setParkingData(res.overview);
      }
    } catch (err) {
      console.error("Failed to fetch parking overview:", err);
    } finally {
      setIsOverviewLoading(false);
      setIsRefreshingOverview(false);
    }
  };

  useEffect(() => {
    let active = true;
    getStudentParkingOverview()
      .then((res) => {
        if (active && res.success && res.overview) {
          setParkingData(res.overview);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch parking overview:", err);
      })
      .finally(() => {
        if (active) setIsOverviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const occupied = parkingData.occupied;
  const totalCapacity = parkingData.totalCapacity;
  const available = parkingData.available;

  const carsCount = parkingData.carsCount;
  const carsCapacity = Number(parkingData.carsCapacity || 0);
  const carsPercentage = parkingData.carsPercentage;

  const motorcycleCount = parkingData.motorcycleCount;
  const motorcycleCapacity = Number(parkingData.motorcycleCapacity || 0);
  const motorcyclePercentage = parkingData.motorcyclePercentage;

  // SVG Donut Chart Calculations (guarded against 0 capacity)
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const occupancyRatio =
    totalCapacity > 0 ? Math.min(1, Math.max(0, occupied / totalCapacity)) : 0;
  const strokeDashoffset = circumference * (1 - occupancyRatio);

  const liveRate = totalCapacity > 0 ? Math.round((occupied / totalCapacity) * 100) : 0;
  const statusSummary = isOverviewLoading
    ? "Loading current campus parking status..."
    : available === 0 && totalCapacity > 0
    ? "Campus parking is currently at full capacity."
    : liveRate >= 75
    ? "Campus parking is getting busy; consider checking the forecast below before arriving."
    : "Current status indicates spaces are available for incoming vehicles.";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans pb-32 transition-colors duration-300">
      {/* Top Header */}
      <Header currentUser={currentUser} />

      {/* Main Content Area */}
      <main className="mx-auto max-w-5xl p-4 sm:p-8 space-y-6">
        {/* BANNER HEADER */}
        <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs transition-colors duration-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-poppins text-xl sm:text-2xl font-extrabold text-[#0053CC] dark:text-blue-400">
              Parking Information
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {statusSummary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadOverview(true)}
            disabled={isRefreshingOverview || isOverviewLoading}
            className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#0053CC] dark:text-blue-400 ${
                isRefreshingOverview ? "animate-spin" : ""
              }`}
            />
            <span>Refresh Live Status</span>
          </button>
        </div>

        {/* LIVE CAMPUS OCCUPANCY GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT COLUMN: OCCUPANCY RING CARD */}
          <div className="lg:col-span-5 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs flex flex-col justify-between transition-colors duration-300">
            {/* Circular Donut Progress */}
            <div className="flex flex-col items-center justify-center py-4">
              <div className="relative flex items-center justify-center w-48 h-48">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
                  <circle
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="#1166D8"
                    strokeWidth="16"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="butt"
                    className="transition-all duration-500"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <div className="font-poppins text-2xl sm:text-3xl font-extrabold tracking-tight">
                    <span className="text-slate-900 dark:text-white">{occupied}</span>
                    <span className="text-slate-400 dark:text-slate-500 font-bold">
                      {" "}
                      / {totalCapacity}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Currently Inside
                  </span>
                </div>
              </div>
            </div>

            {/* Occupancy Breakdown List */}
            <div className="space-y-3.5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-[#1166D8] inline-block shrink-0" />
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Occupied
                  </span>
                </div>
                <span className="font-bold text-slate-900 dark:text-white">
                  {occupied}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-slate-300 dark:bg-slate-600 inline-block shrink-0" />
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Available
                  </span>
                </div>
                <span className="font-bold text-slate-900 dark:text-white">
                  {available}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-slate-300 dark:bg-slate-600 inline-block shrink-0" />
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Total Capacity
                  </span>
                </div>
                <span className="font-bold text-slate-900 dark:text-white">
                  {totalCapacity}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: LIVE VEHICLE TYPES & CAMPUS GATE STATUS */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            {/* CARD 1: Parking by Vehicle types */}
            <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs transition-colors duration-300 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-poppins text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Live Occupancy by Vehicle Type
                </h2>
                <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/70">
                  Real-Time Gate Count
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-0 sm:divide-x divide-slate-200 dark:divide-slate-800 my-auto py-2">
                {/* Cars Column */}
                <div className="sm:pr-6 space-y-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 p-1.5">
                    <img
                      src={carIcon}
                      alt="Car Icon"
                      className="h-7 w-7 object-contain"
                    />
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-1">
                    Cars Inside
                  </p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {carsCount}
                    {carsCapacity > 0 && (
                      <span className="text-xs font-semibold text-slate-400 ml-1">
                        / {carsCapacity}
                      </span>
                    )}
                    <span className="text-xs font-normal text-slate-400 ml-1.5">
                      ({carsPercentage})
                    </span>
                  </p>
                </div>

                {/* Motorcycle Column */}
                <div className="sm:pl-6 space-y-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/50 p-1.5">
                    <img
                      src={motorIcon}
                      alt="Motorcycle Icon"
                      className="h-7 w-7 object-contain"
                    />
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-1">
                    Motorcycles Inside
                  </p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {motorcycleCount}
                    {motorcycleCapacity > 0 && (
                      <span className="text-xs font-semibold text-slate-400 ml-1">
                        / {motorcycleCapacity}
                      </span>
                    )}
                    <span className="text-xs font-normal text-slate-400 ml-1.5">
                      ({motorcyclePercentage})
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 text-[#0053CC] dark:text-blue-400 shrink-0" />
                <span>
                  San Bartolome Campus live gate count ({liveRate}% current utilization). Use the forecast tool below to estimate availability for upcoming arrivals.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* INTEGRATED PREDICTIVE PARKING FORECAST SECTION */}
        <StudentPredictionPanel />
      </main>
      <BottomNav />
    </div>
  );
}
