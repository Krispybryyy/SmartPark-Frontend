import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AdminLayout } from "@/components/AdminLayout";
import CarIcon from "@/assets/car-icon.svg";
import MotorIcon from "@/assets/motor-icon.svg";
import { getParkingAnalytics, type ParkingAnalyticsData } from "@/api/parkingApi";
import { AdminPredictionPanel } from "@/components/prediction/AdminPredictionPanel";

export default function ParkingAnalytics() {
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<ParkingAnalyticsData>({
    vehiclesEntering24h: 0,
    vehiclesExiting24h: 0,
    peakParkingHour: "10:00 AM",
    distribution: {
      cars: 0,
      motorcycles: 0,
      total: 0,
      carPercentage: 50,
      motorcyclePercentage: 50,
    },
    weeklyUtilization: {
      Mon: 0,
      Tue: 0,
      Wed: 0,
      Thu: 0,
      Fri: 0,
      Sat: 0,
      Sun: 0,
    },
  });

  const loadAnalytics = () => {
    setIsLoading(true);
    setFetchError(null);
    return getParkingAnalytics()
      .then((res) => {
        if (res.success && res.data) {
          setAnalytics(res.data);
        } else {
          setFetchError("Unable to load parking analytics data.");
        }
      })
      .catch((err) => {
        console.error("Failed to fetch parking analytics:", err);
        setFetchError("Unable to load parking analytics data. Please try again.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  // Find max weekly count to normalize bar heights
  const days: Array<keyof typeof analytics.weeklyUtilization> = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const maxWeeklyCount = Math.max(1, ...days.map((d) => analytics.weeklyUtilization[d] || 0));

  return (
    <AdminLayout>
      {/* Back Button & Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/admin/parking")}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="font-poppins text-xl font-bold text-[#0053CC] dark:text-blue-400">
            Parking Analytics & Forecast
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time visitor, traffic, and occupancy forecasts.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="h-8 w-8 text-[#0053CC] animate-spin" />
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading parking analytics...</p>
        </div>
      ) : fetchError ? (
        <div className="rounded-3xl border-2 border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-8 flex flex-col items-center justify-center text-center space-y-3">
          <p className="text-sm font-bold text-rose-700 dark:text-rose-400">{fetchError}</p>
          <button
            type="button"
            onClick={loadAnalytics}
            className="px-4 py-2 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Top Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xs transition-colors">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Vehicles entering</p>
              <h3 className="font-poppins text-2xl font-bold text-slate-900 dark:text-white mt-2">
                {analytics.vehiclesEntering24h}
              </h3>
              <p className="text-[10px] text-slate-400 mt-1">Past 24hrs</p>
            </div>
            <div className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xs transition-colors">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Vehicles exiting</p>
              <h3 className="font-poppins text-2xl font-bold text-slate-900 dark:text-white mt-2">
                {analytics.vehiclesExiting24h}
              </h3>
              <p className="text-[10px] text-slate-400 mt-1">Past 24hrs</p>
            </div>
            <div className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xs transition-colors">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered Vehicles</p>
              <h3 className="font-poppins text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
                {analytics.distribution.total}
              </h3>
              <p className="text-[10px] text-slate-400 mt-1">Approved & Cleared</p>
            </div>
            <div className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xs transition-colors">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Peak parking hours</p>
              <h3 className="font-poppins text-2xl font-bold text-slate-900 dark:text-white mt-2">
                {analytics.peakParkingHour}
              </h3>
              <p className="text-[10px] text-slate-400 mt-1">Highest gate entries</p>
            </div>
          </div>

          {/* Utilization & Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4 transition-colors">
              <div className="flex items-center justify-between">
                <h3 className="font-poppins text-sm font-bold text-slate-900 dark:text-white">
                  Weekly Parking Utilization
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                  Past 7 Days
                </span>
              </div>

              <div className="h-48 flex items-end justify-between gap-2 pt-6 px-2 border-b border-slate-100 dark:border-slate-800">
                {days.map((day) => {
                  const count = analytics.weeklyUtilization[day] || 0;
                  const heightPercent = maxWeeklyCount > 0 ? Math.max(12, Math.round((count / maxWeeklyCount) * 100)) : 12;
                  return (
                    <div key={day} className="w-full bg-slate-100 dark:bg-slate-800 rounded-t-lg flex flex-col justify-end h-full group relative">
                      <div
                        className="bg-[#0053CC] dark:bg-blue-500 rounded-t-lg transition-all hover:bg-blue-600 relative"
                        style={{ height: `${heightPercent}%` }}
                      >
                        <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-600 dark:text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded shadow-xs border border-slate-200 dark:border-slate-800">
                          {count}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-medium px-2">
                {days.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between space-y-4 transition-colors">
              <h3 className="font-poppins text-sm font-bold text-slate-900 dark:text-white">
                Vehicle Type Distribution
              </h3>
              <div className="flex items-center justify-center my-auto py-4">
                <div className="relative flex items-center justify-center h-28 w-28">
                  <svg className="h-full w-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-100 dark:text-slate-800"
                      strokeWidth="3.8"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-[#0053CC] dark:text-blue-400"
                      strokeDasharray={`${analytics.distribution.carPercentage}, 100`}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <span className="font-poppins text-lg font-bold text-slate-900 dark:text-white">
                      {analytics.distribution.total}
                    </span>
                    <p className="text-[9px] text-slate-400 font-medium uppercase">total</p>
                  </div>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src={CarIcon} alt="Car" className="h-3.5 w-3.5 object-contain" />
                    <span className="text-slate-600 dark:text-slate-400">
                      Cars ({analytics.distribution.carPercentage}%)
                    </span>
                  </div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {analytics.distribution.cars}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src={MotorIcon} alt="Motorcycle" className="h-3.5 w-3.5 object-contain" />
                    <span className="text-slate-600 dark:text-slate-400">
                      Motorcycles ({analytics.distribution.motorcyclePercentage}%)
                    </span>
                  </div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {analytics.distribution.motorcycles}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Predictive Parking Analytics & Forecast Section */}
          <AdminPredictionPanel />
        </>
      )}
    </AdminLayout>
  );
}