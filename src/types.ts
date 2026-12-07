export type UserRole = 'STUDENT' | 'FACULTY' | 'ADMIN';

export type VehicleType = 'HATCHBACK' | 'SEDAN' | 'SUV' | 'EV' | 'TWO_WHEELER';

export type PageRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'offer-ride'
  | 'find-ride'
  | 'ride-details'
  | 'bookings'
  | 'history'
  | 'analytics'
  | 'profile'
  | 'admin';

export interface UserProfile {
  userId: number;
  name: string;
  email: string;
  phoneNumber: string;
  department: string;
  role: UserRole;
  active: boolean;
  roleSummary: string;
  priorityScore: number;
  maxMonthlyAllowance: number;
  usn?: string | null;
  semester?: number | null;
  residentialZone?: string | null;
  facultyId?: string | null;
  designation?: string | null;
  officeBlock?: string | null;
}

export interface RideItem {
  rideId: number;
  driverId: number;
  driverName: string;
  driverRole: UserRole;
  driverDepartment: string;
  startLocation: string;
  destination: string;
  startLat: number;
  startLng: number;
  destLat: number;
  destLng: number;
  rideDate: string;
  departureTime: string;
  vehicleType: VehicleType;
  vehicleRegNumber: string;
  totalCapacity: number;
  availableSeats: number;
  costPerPassenger: number;
  distanceKm: number;
  distanceSource: 'OSRM_ROUTED' | 'ESTIMATED_FALLBACK';
  estimatedDurationMinutes: number;
  instructions?: string;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  createdAt?: string;
  approvedPassengers?: Array<{
    booking_id: number;
    passenger_id: number;
    seats_allocated: number;
    total_fare: number;
    status: string;
    passenger_name: string;
    passenger_department: string;
  }>;
}

export interface RideRequestItem {
  request_id: number;
  ride_id: number;
  passenger_id: number;
  passenger_name?: string;
  passenger_role?: UserRole;
  passenger_department?: string;
  seats_requested: number;
  pickup_note?: string;
  priority_score: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  requested_at: string;
  start_location?: string;
  destination?: string;
  ride_date?: string;
  departure_time?: string;
  cost_per_passenger?: number;
  distance_km?: number;
  distance_source?: string;
  vehicle_type?: VehicleType;
  ride_status?: string;
  driver_name?: string;
}

export interface BookingItem {
  booking_id: number;
  request_id: number;
  ride_id: number;
  passenger_id: number;
  seats_allocated: number;
  total_fare: number;
  status: 'APPROVED' | 'CANCELLED' | 'COMPLETED';
  allocated_at: string;
  start_location?: string;
  destination?: string;
  ride_date?: string;
  departure_time?: string;
  distance_km?: number;
  distance_source?: string;
  vehicle_type?: VehicleType;
  ride_status?: string;
  driver_name?: string;
}

export interface RideHistoryItem {
  history_id: number;
  ride_id: number;
  user_id: number;
  participation_role: 'DRIVER' | 'PASSENGER';
  ride_status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  distance_km: number;
  fuel_consumed_litres: number;
  estimated_co2_saved_kg: number;
  recorded_at: string;
  start_location: string;
  destination: string;
  ride_date: string;
  departure_time: string;
  vehicle_type: VehicleType;
  distance_source: string;
}

export interface MonthlyTrend {
  monthLabel: string;
  sharedRides: number;
  individualVehicleTripsAvoided: number;
  estimatedFuelSavedLitres: number;
  estimatedCo2AvoidedKg: number;
  totalDistanceKm: number;
}

export interface AnalyticsSummary {
  totalUsers: number;
  activeRides: number;
  availableSeats: number;
  completedRides: number;
  totalDistanceKm: number;
  estimatedFuelSavedLitres: number;
  estimatedCo2AvoidedKg: number;
  estimatedCostSavings: number;
  individualVehiclesAvoided: number;
  totalPassengersShared: number;
  config: {
    fuelPricePerLitre: number;
    individualVehicleOccupancy: number;
    baselineEmissionFactor: number;
  };
  vehicleBreakdown: Record<string, number>;
  vehicleRegistry: Array<{
    type: VehicleType;
    mileageKmPerLitre: number;
    emissionFactorKgPerLitre: number;
    count: number;
  }>;
  methodologyNote: string;
  monthlyTrends: MonthlyTrend[];
}
