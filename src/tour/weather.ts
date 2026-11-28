import type { TourResult, WeatherError, WeatherForecast, WeatherReport } from "./types";

const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export function assessWeather(forecasts: WeatherForecast[]): TourResult<WeatherReport, WeatherError> {
  if (!Array.isArray(forecasts)) return { ok: false, code: "INVALID_INPUT" };
  for (const forecast of forecasts) {
    if (!forecast || typeof forecast !== "object" || !id(forecast.id) ||
      !integer(forecast.windKph, 0, 300) || !integer(forecast.gustKph, 0, 300) ||
      forecast.gustKph < forecast.windKph || !integer(forecast.visibilityMeters, 0, 100_000) ||
      !integer(forecast.temperatureC, -80, 60) || typeof forecast.freezingRain !== "boolean") {
      return { ok: false, code: "INVALID_INPUT" };
    }
  }
  if (new Set(forecasts.map((forecast) => forecast.id)).size !== forecasts.length) return { ok: false, code: "DUPLICATE_ID" };
  let maxScore = 0;
  const lines: WeatherReport["forecasts"] = forecasts.map((forecast) => {
    const score = Number(forecast.windKph >= 40) + 2 * Number(forecast.windKph >= 80) +
      Number(forecast.gustKph >= 100) + Number(forecast.visibilityMeters < 1000) +
      Number(forecast.visibilityMeters < 200) + Number(forecast.temperatureC < -20) +
      2 * Number(forecast.freezingRain);
    maxScore = Math.max(maxScore, score);
    return { id: forecast.id, score, level: score >= 4 ? "red" : score >= 2 ? "amber" : "green" };
  });
  return { ok: true, value: { forecasts: lines, worst: maxScore >= 4 ? "red" : maxScore >= 2 ? "amber" : "green" } };
}
