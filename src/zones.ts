export type Zone = "HOME" | "EU" | "NA" | "WORLD";

const ZONE_BY_COUNTRY: Record<string, Zone> = {
  FR: "HOME",
  BE: "EU",
  DE: "EU",
  ES: "EU",
  IT: "EU",
  CA: "NA",
  US: "NA",
};

export const RATES: Record<Zone, { base: number; perKg: number }> = {
  HOME: { base: 3, perKg: 0.5 },
  EU: { base: 6, perKg: 1 },
  NA: { base: 12, perKg: 2 },
  WORLD: { base: 18, perKg: 3 },
};

export function normalizeDestination(destination: string): string {
  return destination.trim().toUpperCase();
}

export function zoneOf(destination: string): Zone {
  return ZONE_BY_COUNTRY[normalizeDestination(destination)] ?? "WORLD";
}