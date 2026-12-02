import axios from "axios";

export type VehicleCategoryFilter = "ALL" | "CAR" | "MOTORCYCLE";
export type DemandLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
export type ReliabilityLevel = "LOW" | "MODERATE" | "HIGH";

export interface ScopedPredictionMetrics {
  category: VehicleCategoryFilter;
  capacity: number;
  predictedOccupancy: number;
  predictedAvailable: number;
  utilization: number;
  demandLevel: DemandLevel;
}

export interface PredictionReliability {
  level: ReliabilityLevel;
  explanations: string[];
}

/**
 * Sanitized Student prediction payload matching backend toStudentPredictionData().
 * Strictly excludes admin-only source telemetry (dataSources, dataQuality, comparisons).
 */
export interface StudentPredictionData {
  targetTimestamp: string;
  timezone: "Asia/Manila";
  requestedTime: string;
  predictionBucket: string;
  dayOfWeek: string;
  dayOfWeekIndex: number;
  hourOfDay: number;
  vehicleCategoryFilter: VehicleCategoryFilter;
  scoped: ScopedPredictionMetrics;
  demandLevel: DemandLevel;
  reliability: PredictionReliability;
  disclaimer: string;
  limitations: string[];
}

export interface AdminCategoryBreakdown {
  car: number;
  motorcycle: number;
  total: number;
}

export interface AdminSourceTelemetry {
  sampleCount: number;
  distinctDates: number;
  contribution: number;
  weightedMeanCars: number | null;
  weightedMeanMotorcycles: number | null;
}

/**
 * Complete Admin prediction payload matching backend PredictionResult.
 */
export interface AdminPredictionData {
  targetTimestamp: string;
  timezone: "Asia/Manila";
  requestedTime: string;
  predictionBucket: string;
  dayOfWeek: string;
  dayOfWeekIndex: number;
  hourOfDay: number;
  vehicleCategoryFilter: VehicleCategoryFilter;
  scoped: ScopedPredictionMetrics;
  capacities: AdminCategoryBreakdown;
  predictedOccupancy: AdminCategoryBreakdown;
  predictedAvailable: AdminCategoryBreakdown;
  utilization: AdminCategoryBreakdown;
  demandLevel: DemandLevel;
  reliability: PredictionReliability;
  dataSources: {
    actual: AdminSourceTelemetry;
    simulated: AdminSourceTelemetry;
  };
  dataQuality: {
    simulatedCarCapacityCappedSamples: number;
    totalSimulatedSamplesEvaluated: number;
    warnings: string[];
  };
  comparisons: {
    actualMean: AdminCategoryBreakdown | null;
    simulatedMean: AdminCategoryBreakdown | null;
    historicalComparisonAvailable: boolean;
  };
  limitations: string[];
}

export interface PredictionApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type PredictionErrorKind =
  | "CANCELLED"
  | "VALIDATION_ERROR"
  | "PAST_TIME"
  | "HORIZON_EXCEEDED"
  | "INSUFFICIENT_DATA"
  | "AUTH_ERROR"
  | "FORBIDDEN"
  | "NETWORK_ERROR"
  | "SERVER_ERROR";

export interface ParsedPredictionError {
  kind: PredictionErrorKind;
  statusCode?: number;
  message: string;
}

/**
 * Builds query string using URLSearchParams so '+' in '+08:00' is encoded safely as '%2B08%3A00'.
 */
export function buildPredictionQueryString(
  targetDateTime: string,
  vehicleType: VehicleCategoryFilter = "ALL"
): string {
  const params = new URLSearchParams();
  params.set("targetDateTime", targetDateTime);
  params.set("vehicleType", vehicleType);
  return params.toString();
}

/**
 * Parses prediction API errors into explicit, user-friendly UI error categories without exposing internals.
 */
export function parsePredictionApiError(err: unknown): ParsedPredictionError {
  if (axios.isCancel(err)) {
    return {
      kind: "CANCELLED",
      message: "Request cancelled.",
    };
  }

  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return {
        kind: "NETWORK_ERROR",
        message: "Unable to reach the prediction server. Please check your internet connection and try again.",
      };
    }

    const status = err.response.status;
    const serverMessage =
      typeof err.response.data?.message === "string" && err.response.data.message.trim().length > 0
        ? err.response.data.message.trim()
        : undefined;

    if (status === 401) {
      return {
        kind: "AUTH_ERROR",
        statusCode: 401,
        message: "Your session has expired or is unauthorized. Please sign in again to load parking forecasts.",
      };
    }

    if (status === 403) {
      return {
        kind: "FORBIDDEN",
        statusCode: 403,
        message: serverMessage || "You do not have administrative permission to view this prediction data.",
      };
    }

    if (status === 404) {
      return {
        kind: "INSUFFICIENT_DATA",
        statusCode: 404,
        message:
          serverMessage ||
          "Insufficient historical or baseline data is available for the requested weekday and hour.",
      };
    }

    if (status === 400) {
      const lower = (serverMessage || "").toLowerCase();
      if (lower.includes("horizon")) {
        return {
          kind: "HORIZON_EXCEEDED",
          statusCode: 400,
          message: serverMessage || "Target date exceeds the allowed 1-calendar-month forecast horizon.",
        };
      }
      if (lower.includes("past")) {
        return {
          kind: "PAST_TIME",
          statusCode: 400,
          message: serverMessage || "Target date and time cannot be in the past.",
        };
      }
      return {
        kind: "VALIDATION_ERROR",
        statusCode: 400,
        message: serverMessage || "Invalid prediction date, time, or vehicle category parameter.",
      };
    }

    return {
      kind: "SERVER_ERROR",
      statusCode: status,
      message: "The prediction service encountered an error while computing the forecast. Please try again later.",
    };
  }

  if (err instanceof Error && err.name === "AbortError") {
    return {
      kind: "CANCELLED",
      message: "Request cancelled.",
    };
  }

  return {
    kind: "SERVER_ERROR",
    message: "An unexpected error occurred while fetching the parking forecast.",
  };
}
