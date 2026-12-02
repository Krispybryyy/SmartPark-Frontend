import type { DemandLevel, ReliabilityLevel, VehicleCategoryFilter } from "@/api/predictionApi";

export const VEHICLE_CATEGORY_OPTIONS: ReadonlyArray<{
  value: VehicleCategoryFilter;
  label: string;
  shortLabel: string;
}> = [
  { value: "ALL", label: "All Vehicles", shortLabel: "All" },
  { value: "CAR", label: "Cars", shortLabel: "Cars" },
  { value: "MOTORCYCLE", label: "Motorcycles", shortLabel: "Motorcycles" },
];

export const DEMAND_LEVEL_STYLES: Record<
  DemandLevel,
  {
    label: string;
    description: string;
    badgeClass: string;
    cardClass: string;
    textClass: string;
    barClass: string;
  }
> = {
  LOW: {
    label: "Low Demand",
    description: "Below 40% capacity — ample open parking expected",
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    cardClass:
      "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70",
    textClass: "text-emerald-600 dark:text-emerald-400",
    barClass: "bg-emerald-500 dark:bg-emerald-400",
  },
  MODERATE: {
    label: "Moderate Demand",
    description: "40%–69% capacity — steady campus traffic expected",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    cardClass:
      "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70",
    textClass: "text-amber-600 dark:text-amber-400",
    barClass: "bg-amber-500 dark:bg-amber-400",
  },
  HIGH: {
    label: "High Demand",
    description: "70%–89% capacity — parking fills quickly during this hour",
    badgeClass:
      "bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800",
    cardClass:
      "bg-orange-50/70 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800/70",
    textClass: "text-orange-600 dark:text-orange-400",
    barClass: "bg-orange-500 dark:bg-orange-400",
  },
  CRITICAL: {
    label: "Critical Demand",
    description: "90%+ capacity — very few or no open spaces expected",
    badgeClass:
      "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    cardClass:
      "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70",
    textClass: "text-rose-600 dark:text-rose-400",
    barClass: "bg-rose-500 dark:bg-rose-400",
  },
};

export const RELIABILITY_LEVEL_STYLES: Record<
  ReliabilityLevel,
  {
    label: string;
    badgeClass: string;
  }
> = {
  HIGH: {
    label: "High Reliability",
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
  MODERATE: {
    label: "Moderate Reliability",
    badgeClass:
      "bg-blue-50 dark:bg-blue-950/50 text-[#0053CC] dark:text-blue-300 border-blue-200 dark:border-blue-800",
  },
  LOW: {
    label: "Low Reliability",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
};
