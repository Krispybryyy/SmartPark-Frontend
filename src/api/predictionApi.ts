import api from "./axios";
import {
  buildPredictionQueryString,
  parsePredictionApiError,
  type AdminCategoryBreakdown,
  type AdminPredictionData,
  type AdminSourceTelemetry,
  type DemandLevel,
  type ParsedPredictionError,
  type PredictionApiResponse,
  type PredictionErrorKind,
  type PredictionReliability,
  type ReliabilityLevel,
  type ScopedPredictionMetrics,
  type StudentPredictionData,
  type VehicleCategoryFilter,
} from "@/lib/predictionClientHelpers";

export {
  buildPredictionQueryString,
  parsePredictionApiError,
  type AdminCategoryBreakdown,
  type AdminPredictionData,
  type AdminSourceTelemetry,
  type DemandLevel,
  type ParsedPredictionError,
  type PredictionApiResponse,
  type PredictionErrorKind,
  type PredictionReliability,
  type ReliabilityLevel,
  type ScopedPredictionMetrics,
  type StudentPredictionData,
  type VehicleCategoryFilter,
};

/**
 * Fetches sanitized parking forecast for Student users via GET /api/student/parking/predict.
 */
export async function getStudentParkingPrediction(
  targetDateTime: string,
  vehicleType: VehicleCategoryFilter = "ALL",
  signal?: AbortSignal
): Promise<PredictionApiResponse<StudentPredictionData>> {
  const query = buildPredictionQueryString(targetDateTime, vehicleType);
  const res = await api.get<PredictionApiResponse<StudentPredictionData>>(
    `/student/parking/predict?${query}`,
    signal ? { signal } : undefined
  );
  return res.data;
}

/**
 * Fetches full parking forecast & source telemetry for Admin users via GET /api/admin/parking/predict.
 */
export async function getAdminParkingPrediction(
  targetDateTime: string,
  vehicleType: VehicleCategoryFilter = "ALL",
  signal?: AbortSignal
): Promise<PredictionApiResponse<AdminPredictionData>> {
  const query = buildPredictionQueryString(targetDateTime, vehicleType);
  const res = await api.get<PredictionApiResponse<AdminPredictionData>>(
    `/admin/parking/predict?${query}`,
    signal ? { signal } : undefined
  );
  return res.data;
}
