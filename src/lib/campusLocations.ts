export interface CampusPoint {
  name: string;
  lat: number;
  lng: number;
  kind: 'pickup' | 'campus';
}

export const CAMPUS_PRESETS: CampusPoint[] = [
  { name: 'Main Campus East Gate', lat: 12.9237, lng: 77.4987, kind: 'campus' },
  { name: 'Engineering Block C', lat: 12.9242, lng: 77.4992, kind: 'campus' },
  { name: 'Green Tech Innovation Hub', lat: 12.9254, lng: 77.5011, kind: 'campus' },
  { name: 'Indiranagar Metro Gate', lat: 12.9784, lng: 77.6408, kind: 'pickup' },
  { name: 'Koramangala 4th Block', lat: 12.9352, lng: 77.6245, kind: 'pickup' },
  { name: 'Jayanagar 4th Block', lat: 12.9299, lng: 77.5824, kind: 'pickup' },
  { name: 'Whitefield ITPL', lat: 12.9850, lng: 77.7366, kind: 'pickup' },
  { name: 'Hebbal Flyover', lat: 13.0358, lng: 77.5970, kind: 'pickup' },
  { name: 'Banashankari Bus Terminal', lat: 12.9152, lng: 77.5736, kind: 'pickup' },
];

export const VEHICLE_MILEAGE_LABELS: Record<string, { label: string; mileage: number }> = {
  EV: { label: 'Electric Vehicle', mileage: 42.0 },
  HATCHBACK: { label: 'Hatchback', mileage: 18.5 },
  SEDAN: { label: 'Sedan', mileage: 15.8 },
  SUV: { label: 'SUV', mileage: 12.2 },
  TWO_WHEELER: { label: 'Two-Wheeler', mileage: 48.0 },
};

export function formatVehicleLabel(v: string): string {
  return VEHICLE_MILEAGE_LABELS[v]?.label || v;
}

export function getDefaultFutureDate(daysAhead = 1): string {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}
