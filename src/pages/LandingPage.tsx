import { ArrowRight, MapPin, ShieldCheck, Leaf } from 'lucide-react';
import { AnalyticsSummary, PageRoute, UserProfile } from '../types';

interface LandingPageProps {
  user: UserProfile | null;
  summary: AnalyticsSummary | null;
  onNavigate: (page: PageRoute) => void;
}

export default function LandingPage({ user, summary, onNavigate }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#1B241F]">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2E7E3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-bold tracking-tight text-[#113C2A] whitespace-nowrap shrink-0"
          >
            EcoRide
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#54645B]" aria-label="Main Navigation">
            <a href="#capabilities" className="hover:text-[#113C2A] hover:underline whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#impact" className="hover:text-[#113C2A] hover:underline whitespace-nowrap shrink-0">
              Campus Impact
            </a>
            <button
              onClick={() => onNavigate(user ? 'find-ride' : 'register')}
              className="hover:text-[#113C2A] hover:underline whitespace-nowrap shrink-0"
            >
              {user ? 'Find a Ride' : 'Create Account'}
            </button>
            <button
              onClick={() => onNavigate(user ? 'analytics' : 'login')}
              className="hover:text-[#113C2A] hover:underline whitespace-nowrap shrink-0"
            >
              {user ? 'Analytics' : 'Campus Portal'}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              onClick={() => onNavigate(user ? 'dashboard' : 'login')}
              className="rounded-lg bg-[#113C2A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1B7A4B] whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-6 pt-10 pb-8 lg:pt-14">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between rounded-2xl border border-[#E2E7E3] bg-white p-8 lg:col-span-6 lg:p-12">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#1B7A4B]">
                  Sustainable Campus Carpool Platform · Student &amp; Faculty Network
                </p>
                <h1
                  className="mt-4 font-display font-bold tracking-tight text-[#113C2A]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.4rem)', lineHeight: 1.08, textWrap: 'balance' }}
                >
                  Shared campus commutes built for daily academic schedules.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#54645B]">
                  Coordinate verified rides between students and faculty across city corridors, share fuel expenses fairly, and track modeled reductions in vehicles entering campus.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onNavigate(user ? 'find-ride' : 'register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#113C2A] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1B7A4B] whitespace-nowrap"
                >
                  <span>{user ? 'Browse Active Rides' : 'Join Campus Carpool'}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
                <button
                  onClick={() => onNavigate(user ? 'offer-ride' : 'login')}
                  className="rounded-lg border border-[#E2E7E3] bg-white px-5 py-3 text-sm font-semibold text-[#1B241F] transition-colors hover:bg-[#F6F7F5] whitespace-nowrap"
                >
                  {user ? 'Offer a Ride' : 'Sign In with Campus ID'}
                </button>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-[#E2E7E3] bg-[#DCE5DF] lg:col-span-6">
              <img
                src="/src/assets/images/hero_campus_carpool_1796614170465.jpg"
                alt="Electric sedan arriving along a tree-lined university campus boulevard"
                referrerPolicy="no-referrer"
                className="h-72 w-full object-cover lg:h-full"
              />
            </div>
          </div>

          {/* Full-width 4-Column KPI Strip below hero split */}
          <div id="impact" className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
              <div className="text-xs font-medium text-[#54645B]">Registered Campus Members</div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[#113C2A] tabular-nums">
                {summary ? summary.totalUsers : '—'}
              </div>
              <div className="mt-1 text-xs text-[#54645B]">Verified students &amp; faculty</div>
            </div>
            <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
              <div className="text-xs font-medium text-[#54645B]">Active Scheduled Rides</div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[#113C2A] tabular-nums">
                {summary ? summary.activeRides : '—'}
              </div>
              <div className="mt-1 text-xs text-[#54645B]">
                {summary ? `${summary.availableSeats} open seats today` : 'Updated live'}
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
              <div className="text-xs font-medium text-[#54645B]">Estimated Fuel Saved</div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[#1B7A4B] tabular-nums">
                {summary ? `${summary.estimatedFuelSavedLitres} L` : '—'}
              </div>
              <div className="mt-1 text-xs text-[#54645B]">Modeled vs. solo commutes</div>
            </div>
            <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
              <div className="text-xs font-medium text-[#54645B]">Estimated CO2 Avoided</div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[#1B7A4B] tabular-nums">
                {summary ? `${summary.estimatedCo2AvoidedKg} kg` : '—'}
              </div>
              <div className="mt-1 text-xs text-[#54645B]">
                {summary ? `${summary.individualVehiclesAvoided} vehicle trips avoided` : 'Measured route distances'}
              </div>
            </div>
          </div>
        </section>

        {/* Mechanism / Capabilities Asymmetric Bento Section */}
        <section id="capabilities" className="mx-auto max-w-7xl px-6 py-12">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#113C2A] sm:text-3xl">
              Built for predictable university commutes
            </h2>
            <p className="mt-2 text-sm text-[#54645B]">
              Every workflow pairs campus identity verification with route-accurate distance estimation and seat concurrency control.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-[#E2E7E3] bg-white lg:col-span-5">
              <img
                src="/src/assets/images/campus_shared_commute_1796614170015.jpg"
                alt="University students arriving together at a campus drop-off plaza"
                referrerPolicy="no-referrer"
                className="h-64 w-full object-cover"
              />
              <div className="p-6">
                <h3 className="font-display text-lg font-semibold text-[#113C2A]">
                  01. Route-Matched Campus Pickup Corridors
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#54645B]">
                  OpenStreetMap routing and clearly labelled fallback distance estimates compute fuel consumption by vehicle category before passengers request a seat.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:col-span-7">
              <div className="rounded-2xl border border-[#E2E7E3] bg-white p-7">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-[#EDF4EF] p-2.5 text-[#113C2A]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#113C2A]">
                      02. Transactional Seat Allocation &amp; Overbooking Guard
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#54645B]">
                      Passenger requests enter a priority queue and require atomic seat-count locking on approval, guaranteeing two passengers can never claim the final seat.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2E7E3] bg-white p-7">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-[#EDF4EF] p-2.5 text-[#113C2A]">
                    <Leaf className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#113C2A]">
                      03. Transparent Measured vs. Estimated Environmental Impact
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#54645B]">
                      Completed shared trips record exact distance and passenger occupancy while separating measured distance from modeled single-occupancy fuel and CO2 savings.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2E7E3] bg-white p-7">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-[#EDF4EF] p-2.5 text-[#113C2A]">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#113C2A]">
                      04. Role-Specific Workflows &amp; Exportable Campus Reports
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#54645B]">
                      Tailored views for Students, Faculty, and Transport Administrators with instant CSV exports for campus sustainability audits.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Campus Community Proof Adjacent to Impact */}
        <section className="mx-auto max-w-7xl px-6 pb-16">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex items-center gap-5 rounded-2xl border border-[#E2E7E3] bg-white p-6">
              <img
                src="/src/assets/images/avatar_student_commuter_1796614171196.jpg"
                alt="Aarav Kulkarni, Computer Science Student"
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 rounded-full object-cover border border-[#E2E7E3]"
              />
              <div>
                <p className="text-sm leading-relaxed text-[#1B241F]">
                  “Sharing my Koramangala morning drive with two classmates cut my monthly fuel spend by 58% and saved campus parking searches before 9 AM labs.”
                </p>
                <div className="mt-2 text-xs text-[#54645B]">
                  Aarav Kulkarni · Student, Computer Science · 6th Semester
                </div>
              </div>
            </div>

            <div className="flex items-center gap-5 rounded-2xl border border-[#E2E7E3] bg-white p-6">
              <img
                src="/src/assets/images/avatar_faculty_commuter_1796614171027.jpg"
                alt="Dr. Meera Deshmukh, Associate Professor"
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 rounded-full object-cover border border-[#E2E7E3]"
              />
              <div>
                <p className="text-sm leading-relaxed text-[#1B241F]">
                  “Coordinating regular EV rides from Indiranagar Metro has replaced 24 solo vehicle trips this semester across our department.”
                </p>
                <div className="mt-2 text-xs text-[#54645B]">
                  Dr. Meera Deshmukh · Associate Professor, Environmental Engineering
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E7E3] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-[#54645B] sm:flex-row sm:items-center">
          <div>EcoRide — Sustainable Campus Carpool Management System</div>
          <div className="flex items-center gap-6">
            <button onClick={() => onNavigate('login')} className="hover:text-[#113C2A]">
              Sign In
            </button>
            <button onClick={() => onNavigate('register')} className="hover:text-[#113C2A]">
              Register
            </button>
            <a href="/api/analytics/reports/csv" className="hover:text-[#113C2A]">
              Download CSV Report
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
