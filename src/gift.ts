export interface Gift {
  id: string;
  name: string;
  weightKg: number;
  fragile?: boolean;
  /** ISO 3166-1 alpha-2 country code, e.g. "FR". */
  destination: string;
}