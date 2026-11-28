import type { WeatherForecast, WeatherReport, WeatherError, TourResult } from "./types";
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.trim() === v;
const num = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function assessWeather(forecasts: WeatherForecast[]): TourResult<WeatherReport, WeatherError> {
  if (!Array.isArray(forecasts) || !Array.from(forecasts).every(f => f != null && typeof f === "object" && !Array.isArray(f) && id(f.id) && num(f.windKph, 0, 300) && num(f.gustKph, 0, 300) && f.gustKph >= f.windKph && num(f.visibilityMeters, 0, 100000) && num(f.temperatureC, -80, 60) && typeof f.freezingRain === "boolean")) return { ok: false, code: "INVALID_INPUT" };
  if (new Set(forecasts.map(f => f.id)).size !== forecasts.length) return { ok: false, code: "DUPLICATE_ID" };
  let worst: WeatherReport["worst"] = "green";
  const lines: WeatherReport["forecasts"] = forecasts.map(f => {
    const score = Number(f.windKph >= 40) + 2 * Number(f.windKph >= 80) + Number(f.gustKph >= 100) + Number(f.visibilityMeters < 1000) + Number(f.visibilityMeters < 200) + Number(f.temperatureC < -20) + 2 * Number(f.freezingRain);
    const level = score >= 4 ? "red" : score >= 2 ? "amber" : "green";
    if (level === "red" || (level === "amber" && worst === "green")) worst = level;
    return { id: f.id, score, level };
  });
  return { ok: true, value: { forecasts: lines, worst } };
}
