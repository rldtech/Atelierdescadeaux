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

export type CoolingError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface TemperatureSample {
  id: string;
  minute: number;
  temperatureC: number;
}
export interface CoolingReport {
  samples: { id: string; outside: boolean; consecutive: number; alert: boolean }[];
  firstAlertId: string | null;
}

export type VoucherError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface Voucher {
  id: string;
  percent: number;
  limitCents: number;
  startsDay: number;
  endsDay: number;
  uses: number;
}
export interface VoucherOrder {
  id: string;
  amountCents: number;
  day: number;
}
export interface VoucherPlan {
  orders: { id: string; voucherId: string | null; discountCents: number }[];
  totalDiscountCents: number;
  remaining: { id: string; uses: number }[];
}

export type ChargingError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface BatteryLeg {
  id: string;
  consumption: number;
  chargeAfter: number;
}
export interface BatteryReport {
  completed: { id: string; before: number; after: number }[];
  stoppedAt: string | null;
  finalCharge: number;
}

export type MaintenanceError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface MaintenancePart {
  id: string;
  intervalKm: number;
  sinceServiceKm: number;
  mandatory: boolean;
}
export interface MaintenanceReport {
  parts: { id: string; remainingKm: number; status: "ok" | "due" | "overdue" }[];
  departureAllowed: boolean;
}

export type TollError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface TollPassage {
  id: string;
  day: number;
  amountCents: number;
  exempt: boolean;
}
export interface TollReport {
  passages: { id: string; chargedCents: number }[];
  totalCents: number;
}

export type EmissionsError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface EmissionLeg {
  id: string;
  distanceKm: number;
  gramsPerKm: number;
  passengers: number;
}
export interface EmissionsReport {
  legs: { id: string; grossGrams: number; perPersonGrams: number }[];
  grossGrams: number;
}

export type RationsError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface RationRequest {
  id: string;
  quantity: number;
  priority: number;
  minimum: number;
}
export interface RationPlan {
  fulfilled: { id: string; quantity: number }[];
  rejected: string[];
  remaining: number;
}

export type BeaconError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface BeaconReading {
  id: string;
  beacon: string;
  minute: number;
  signal: number;
}
export interface BeaconReport {
  beacons: { beacon: string; latestId: string; age: number; status: "ok" | "weak" | "stale" }[];
}

export type AwardsError = "INVALID_INPUT" | "DUPLICATE_ID";
export interface AwardEntry {
  id: string;
  points: number;
  penalty: number;
  eligible: boolean;
}
export interface AwardReport {
  winners: { id: string; score: number; rank: number }[];
  excluded: string[];
}

export type DelayError = "INVALID_INPUT" | "DUPLICATE_ID" | "LIMIT_EXCEEDED";
export interface DelayEvent {
  id: string;
  delayMinutes: number;
  recoveredMinutes: number;
}
export interface DelayReport {
  events: { id: string; delayMinutes: number }[];
  finalDelayMinutes: number;
  peakDelayMinutes: number;
}
