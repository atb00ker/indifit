import { type HealthResponse, healthResponseSchema } from "@indifit/contracts";
import { apiFetch } from "@web/api/client";
import API from "@web/api/endpoints";

export async function fetchHealth(): Promise<HealthResponse> {
  return apiFetch(API.health, healthResponseSchema);
}
