/** All amounts are integer cents unless a field explicitly states otherwise. */
export type TourResult<T, C extends string> =
  | { ok: true; value: T }
  | { ok: false; code: C };

export type CustomsError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface CustomsParcel {
  id: string;
  zone: "domestic" | "regional" | "international";
  category: "gift" | "food" | "toy";
  valueCents: number;
  weightGrams: number;
}
export interface CustomsAssessment {
  lines: { id: string; dutyCents: number; inspection: boolean }[];
  totalDutyCents: number;
}

export type SlotError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface DeliveryWindow {
  id: string;
  day: number;
  startMinute: number;
  endMinute: number;
  offsetMinutes: number;
  capacity: number;
}
export interface DeliveryRequest {
  id: string;
  earliestUtc: number;
  latestUtc: number;
  durationMinutes: number;
}
export interface SlotPlan {
  assignments: { requestId: string; windowId: string; startUtc: number }[];
  unassigned: string[];
}

export type FuelError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface FuelLeg {
  id: string;
  distanceKm: number;
  terrain: "flat" | "hills" | "mountains";
  temperatureC: number;
  loadKg: number;
}
export interface FuelPlan {
  legs: { id: string; units: number; costCents: number }[];
  totalUnits: number;
  totalCostCents: number;
}

export type InventoryError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface StockLot {
  id: string;
  sku: string;
  quantity: number;
  expiresDay: number | null;
}
export interface StockOrder {
  id: string;
  sku: string;
  quantity: number;
  priority: number;
}
export interface InventoryPlan {
  allocations: { orderId: string; lotId: string; quantity: number }[];
  shortages: { orderId: string; quantity: number }[];
  remaining: { lotId: string; quantity: number }[];
}

export type RouteError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface RouteStop {
  id: string;
  x: number;
  y: number;
  serviceMinutes: number;
  opensAt: number;
  closesAt: number;
}
export interface RoutePlan {
  visits: { id: string; arrival: number; start: number; departure: number }[];
  skipped: string[];
  finishAt: number;
  distance: number;
}

export type InvoiceError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface InvoiceItem {
  id: string;
  quantity: number;
  unitCents: number;
  discountPercent: number;
  taxPercent: number;
}
export interface Invoice {
  lines: { id: string; netCents: number; taxCents: number; totalCents: number }[];
  netCents: number;
  taxCents: number;
  totalCents: number;
}

export type PackingError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface PackingGift {
  id: string;
  weightGrams: number;
  volumeCm3: number;
  priority: number;
}
export interface PackingBox {
  id: string;
  maxWeightGrams: number;
  maxVolumeCm3: number;
}
export interface PackingPlan {
  packed: { giftId: string; boxId: string }[];
  unpacked: string[];
  boxes: { id: string; weightGrams: number; volumeCm3: number }[];
}

export type WeatherError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface WeatherForecast {
  id: string;
  windKph: number;
  gustKph: number;
  visibilityMeters: number;
  temperatureC: number;
  freezingRain: boolean;
}
export interface WeatherReport {
  forecasts: { id: string; score: number; level: "green" | "amber" | "red" }[];
  worst: "green" | "amber" | "red";
}

export type StaffingError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface Worker {
  id: string;
  skills: string[];
  availableFrom: number;
  availableUntil: number;
  maxMinutes: number;
}
export interface Shift {
  id: string;
  skill: string;
  start: number;
  end: number;
}
export interface StaffingPlan {
  assigned: { shiftId: string; workerId: string }[];
  unfilled: string[];
  totals: { workerId: string; minutes: number }[];
}

export type ReturnsError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface SoldItem {
  id: string;
  quantity: number;
  unitCents: number;
  refundable: boolean;
}
export interface ReturnRequest {
  id: string;
  itemId: string;
  quantity: number;
  daysAfterPurchase: number;
}
export interface ReturnsReport {
  decisions: { id: string; accepted: boolean; refundCents: number; reason: "accepted" | "unknown" | "final-sale" | "expired" | "quantity" }[];
  totalCents: number;
}

export type MessagesError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface OutboundMessage {
  id: string;
  text: string;
  priority: number;
  urgent: boolean;
}
export interface MessagePlan {
  sent: { id: string; segments: number; costCents: number }[];
  deferred: string[];
  totalCents: number;
}

export type SealsError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface Seal {
  id: string;
  serial: string;
  declaredChecksum: number;
  issuedDay: number;
  expiresDay: number;
}
export interface SealReport {
  seals: { id: string; checksum: number; valid: boolean; reason: "valid" | "future" | "expired" | "checksum" }[];
  validCount: number;
}

export type PermitsError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface BorderPermit {
  id: string;
  zone: string;
  beginsDay: number;
  endsDay: number;
  entries: number;
}
export interface BorderCrossing {
  id: string;
  zone: string;
  day: number;
}
export interface PermitPlan {
  crossings: { crossingId: string; permitId: string }[];
  rejected: string[];
  remaining: { permitId: string; entries: number }[];
}

export type ReservationError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface RestStation {
  id: string;
  capacity: number;
  opensAt: number;
  closesAt: number;
}
export interface RestRequest {
  id: string;
  start: number;
  end: number;
  partySize: number;
  priority: number;
}
export interface ReservationPlan {
  reservations: { requestId: string; stationId: string }[];
  rejected: string[];
}
