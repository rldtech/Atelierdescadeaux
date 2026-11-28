import type { WeatherForecast, WeatherReport, WeatherError, TourResult } from "./types";

const integer = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const id = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.trim() === s;

export function assessWeather(forecasts: WeatherForecast[]): TourResult<WeatherReport, WeatherError> {
  if (!Array.isArray(forecasts) || Array.from(forecasts).some(f =>
    !f || typeof f !== "object" || Array.isArray(f) || !id(f.id) ||
    !integer(f.windKph, 0, 300) || !integer(f.gustKph, 0, 300) || f.gustKph < f.windKph ||
    !integer(f.visibilityMeters, 0, 100000) || !integer(f.temperatureC, -80, 60) || typeof f.freezingRain !== "boolean")) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (new Set(forecasts.map(f => f.id)).size !== forecasts.length) return { ok: false, code: "DUPLICATE_ID" };
  let worstScore = 0;
  const lines: WeatherReport["forecasts"] = forecasts.map(f => {
    const score = Number(f.windKph >= 40) + 2 * Number(f.windKph >= 80) + Number(f.gustKph >= 100) +
      Number(f.visibilityMeters < 1000) + Number(f.visibilityMeters < 200) +
      Number(f.temperatureC < -20) + 2 * Number(f.freezingRain);
    worstScore = Math.max(worstScore, score);
    const level = score >= 4 ? "red" : score >= 2 ? "amber" : "green";
    return { id: f.id, score, level };
  });
  return { ok: true, value: { forecasts: lines, worst: worstScore >= 4 ? "red" : worstScore >= 2 ? "amber" : "green" } };
}
