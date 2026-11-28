export interface Parcel {
  id: string;
  destination: string;
  weight: number;
  priority: number;
}

export interface Sleigh {
  id: string;
  capacity: number;
  destinations: string[];
}

export interface State {
  parcels: Parcel[];
  sleighs: Sleigh[];
  assignments: Record<string, string>;
  failed: string[];
  loaded: string[];
  shipped: string[];
}
