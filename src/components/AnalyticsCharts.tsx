import { useEffect, useRef } from 'react';
import {
  Chart,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
  ChartConfiguration,
} from 'chart.js';
import { AnalyticsSummary } from '../types';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler
);

function ChartCanvas({ config, heightClass = 'h-64' }: { config: ChartConfiguration; heightClass?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }
    chartRef.current = new Chart(canvasRef.current, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [config]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} />
    </div>
  );
}

export function MonthlyFuelSavingsChart({ summary }: { summary: AnalyticsSummary }) {
  const labels = summary.monthlyTrends.map((m) => m.monthLabel);
  const data = summary.monthlyTrends.map((m) => m.estimatedFuelSavedLitres);

  const config: ChartConfiguration = {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Est. Fuel Saved (Litres)',
          data,
          backgroundColor: '#1B7A4B',
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#EEF2EF' } },
        x: { grid: { display: false } },
      },
    },
  };

  return <ChartCanvas config={config} />;
}

export function MonthlyCarbonChart({ summary }: { summary: AnalyticsSummary }) {
  const labels = summary.monthlyTrends.map((m) => m.monthLabel);
  const data = summary.monthlyTrends.map((m) => m.estimatedCo2AvoidedKg);

  const config: ChartConfiguration = {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Est. CO2 Avoided (kg)',
          data,
          borderColor: '#113C2A',
          backgroundColor: 'rgba(27, 122, 75, 0.12)',
          fill: true,
          tension: 0.3,
          pointBackgroundColor: '#113C2A',
          pointRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#EEF2EF' } },
        x: { grid: { display: false } },
      },
    },
  };

  return <ChartCanvas config={config} />;
}

export function IndividualVsSharedChart({ summary }: { summary: AnalyticsSummary }) {
  const labels = summary.monthlyTrends.map((m) => m.monthLabel);
  const shared = summary.monthlyTrends.map((m) => m.sharedRides);
  const individualAvoided = summary.monthlyTrends.map((m) => m.individualVehicleTripsAvoided + m.sharedRides);

  const config: ChartConfiguration = {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Baseline Individual Trips',
          data: individualAvoided,
          backgroundColor: '#CBD5CE',
          borderRadius: 5,
        },
        {
          label: 'Actual Shared Carpool Trips',
          data: shared,
          backgroundColor: '#113C2A',
          borderRadius: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#EEF2EF' } },
        x: { grid: { display: false } },
      },
    },
  };

  return <ChartCanvas config={config} />;
}

export function VehicleCategoryParticipationChart({ summary }: { summary: AnalyticsSummary }) {
  const entries = summary.vehicleRegistry;
  const config: ChartConfiguration = {
    type: 'doughnut',
    data: {
      labels: entries.map((e) => e.type),
      datasets: [
        {
          data: entries.map((e) => e.count),
          backgroundColor: ['#1B7A4B', '#113C2A', '#65A30D', '#0EA5E9', '#64748B'],
          borderWidth: 2,
          borderColor: '#FFFFFF',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
    },
  };

  return <ChartCanvas config={config} />;
}
