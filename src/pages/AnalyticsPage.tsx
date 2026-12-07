import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { AnalyticsSummary, UserProfile } from '../types';
import {
  IndividualVsSharedChart,
  MonthlyCarbonChart,
  MonthlyFuelSavingsChart,
  VehicleCategoryParticipationChart,
} from '../components/AnalyticsCharts';

interface AnalyticsPageProps {
  user: UserProfile;
  summary: AnalyticsSummary | null;
  onRefreshSummary: () => void;
}

export default function AnalyticsPage({ user, summary, onRefreshSummary }: AnalyticsPageProps) {
  const [fuelPrice, setFuelPrice] = useState(String(summary?.config.fuelPricePerLitre ?? 102.5));
  const [occupancy, setOccupancy] = useState(String(summary?.config.individualVehicleOccupancy ?? 1.15));
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (summary) {
      setFuelPrice(String(summary.config.fuelPricePerLitre));
      setOccupancy(String(summary.config.individualVehicleOccupancy));
    }
  }, [summary]);

  const canConfigure = user.role === 'ADMIN' || user.role === 'FACULTY';

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await apiRequest('/analytics/config', {
        method: 'POST',
        body: JSON.stringify({
          fuelPricePerLitre: Number(fuelPrice),
          individualVehicleOccupancy: Number(occupancy),
        }),
      });
      setMessage('Baseline sustainability parameters updated for upcoming trip calculations.');
      onRefreshSummary();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to update parameters.');
    }
  };

  if (!summary) {
    return <div className="h-72 animate-pulse rounded-xl bg-white border border-[#E2E7E3]" />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E7E3] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#113C2A]">Sustainability Analytics &amp; Reports</h1>
          <p className="mt-1 text-sm text-[#54645B]">{summary.methodologyNote}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/analytics/reports/csv?driverId=${user.userId}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E3] bg-white px-4 py-2 text-xs font-semibold text-[#113C2A] hover:bg-[#F6F7F5]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>My Driver CSV</span>
          </a>
          <a
            href="/api/analytics/reports/csv"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B7A4B]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Campus CSV</span>
          </a>
        </div>
      </div>

      {/* Measured vs Estimated Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <div className="text-xs font-semibold text-[#113C2A]">Measured Campus Trip Totals</div>
          <div className="mt-4 grid grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-[#54645B]">Shared Rides</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">
                {summary.completedRides}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">Passengers Carried</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">
                {summary.totalPassengersShared}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">Distance Shared</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">
                {summary.totalDistanceKm} km
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <div className="text-xs font-semibold text-[#1B7A4B]">Estimated Environmental Savings (Modeled Baseline)</div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="text-xs text-[#54645B]">Fuel Saved</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#1B7A4B] tabular-nums">
                {summary.estimatedFuelSavedLitres} L
              </div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">CO2 Avoided</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#1B7A4B] tabular-nums">
                {summary.estimatedCo2AvoidedKg} kg
              </div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">Trips Avoided</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#113C2A] tabular-nums">
                {summary.individualVehiclesAvoided}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">Cost Savings</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#113C2A] tabular-nums">
                ₹{summary.estimatedCostSavings}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Chart.js Analytics Visuals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Monthly Fuel Savings (Litres, Est.)</h2>
          <p className="mb-4 text-xs text-[#54645B]">Estimated litres saved compared to solo commuting</p>
          <MonthlyFuelSavingsChart summary={summary} />
        </div>

        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Monthly Carbon Emission Reduction (kg CO2, Est.)</h2>
          <p className="mb-4 text-xs text-[#54645B]">Modeled using {summary.config.baselineEmissionFactor} kg CO2/L baseline</p>
          <MonthlyCarbonChart summary={summary} />
        </div>

        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Individual vs. Shared Vehicle Usage</h2>
          <p className="mb-4 text-xs text-[#54645B]">Comparison of solo vehicle trips avoided vs. pooled carpool trips</p>
          <IndividualVsSharedChart summary={summary} />
        </div>

        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Fleet Participation by Vehicle Category</h2>
          <p className="mb-4 text-xs text-[#54645B]">Distribution across campus vehicle efficiency classes</p>
          <VehicleCategoryParticipationChart summary={summary} />
        </div>
      </div>

      {/* Vehicle Efficiency Table & Configurable Assumptions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Vehicle Mileage &amp; Emission Factors</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E7E3] text-xs text-[#54645B]">
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4 text-right">Mileage (km/L)</th>
                  <th className="py-2 pr-4 text-right">Emission Factor (kg/L)</th>
                  <th className="py-2 text-right">Rides Logged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF]">
                {summary.vehicleRegistry.map((v) => (
                  <tr key={v.type}>
                    <td className="py-2.5 pr-4 font-medium text-[#113C2A]">{v.type}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{v.mileageKmPerLitre}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{v.emissionFactorKgPerLitre}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{v.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Configurable Baseline Assumptions</h2>
          <p className="mt-1 text-xs text-[#54645B]">
            Used when computing estimated fuel and cost savings on completed carpool rides.
          </p>
          {message && (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {message}
            </div>
          )}
          <form onSubmit={handleSaveConfig} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Fuel Price per Litre (INR)</label>
              <input
                type="number"
                step="0.5"
                min={50}
                disabled={!canConfigure}
                value={fuelPrice}
                onChange={(e) => setFuelPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm disabled:bg-[#F6F7F5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Avg. Individual Vehicle Occupancy</label>
              <input
                type="number"
                step="0.05"
                min={1}
                max={2.5}
                disabled={!canConfigure}
                value={occupancy}
                onChange={(e) => setOccupancy(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm disabled:bg-[#F6F7F5]"
              />
            </div>
            {canConfigure ? (
              <button
                type="submit"
                className="w-full rounded-lg bg-[#113C2A] py-2 text-xs font-semibold text-white hover:bg-[#1B7A4B]"
              >
                Save Assumptions
              </button>
            ) : (
              <p className="text-xs text-[#728078]">Faculty or Administrator role required to modify campus baseline constants.</p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
