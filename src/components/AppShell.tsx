import { useState } from 'react';
import {
  LayoutDashboard,
  Search,
  PlusCircle,
  ClipboardList,
  History,
  BarChart3,
  UserCircle,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { PageRoute, UserProfile } from '../types';

interface AppShellProps {
  user: UserProfile;
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const PAGE_LABELS: Record<PageRoute, string> = {
  landing: 'Home',
  login: 'Sign In',
  register: 'Register',
  dashboard: 'Dashboard',
  'find-ride': 'Find a Ride',
  'offer-ride': 'Offer a Ride',
  'ride-details': 'Ride Details',
  bookings: 'Bookings & Requests',
  history: 'Ride History',
  analytics: 'Sustainability Analytics',
  profile: 'Profile & Settings',
  admin: 'Campus Admin Console',
};

export default function AppShell({ user, currentPage, onNavigate, onLogout, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ id: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: user.role === 'FACULTY' ? 'Faculty Dashboard' : 'Student Dashboard', icon: LayoutDashboard },
    { id: 'find-ride', label: 'Find a Ride', icon: Search },
    { id: 'offer-ride', label: 'Offer a Ride', icon: PlusCircle },
    { id: 'bookings', label: 'Bookings', icon: ClipboardList },
    { id: 'history', label: 'Ride History', icon: History },
    { id: 'analytics', label: 'Sustainability', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  if (user.role === 'ADMIN') {
    navItems.push({ id: 'admin', label: 'Admin Console', icon: ShieldCheck });
  }

  const handleSelect = (id: PageRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#1B241F] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#E2E7E3] bg-white lg:flex">
        <div>
          <div className="flex h-16 items-center border-b border-[#E2E7E3] px-6">
            <button
              onClick={() => handleSelect('landing')}
              className="font-display text-lg font-bold tracking-tight text-[#113C2A] whitespace-nowrap"
            >
              EcoRide
            </button>
          </div>
          <nav className="space-y-1 p-4" aria-label="Workspace Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#113C2A] text-white'
                      : 'text-[#54645B] hover:bg-[#F2F5F3] hover:text-[#113C2A]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#E2E7E3] p-4">
          <div className="mb-3 px-2">
            <div className="truncate text-sm font-semibold text-[#1B241F]">{user.name}</div>
            <div className="truncate text-xs text-[#54645B]">
              {user.role === 'FACULTY' ? 'Faculty' : user.role === 'ADMIN' ? 'Admin' : 'Student'} · {user.department}
            </div>
          </div>
          <button
            onClick={onLogout}
            className="flex w-full items-center gap-2 rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm font-medium text-[#54645B] transition-colors hover:bg-[#F6F7F5] hover:text-[#113C2A]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/35" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-72 max-w-full flex-col justify-between bg-white p-4">
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-[#E2E7E3] pb-3">
                <span className="font-display text-lg font-bold text-[#113C2A]">EcoRide</span>
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-2 text-[#54645B] hover:bg-[#F6F7F5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        active ? 'bg-[#113C2A] text-white' : 'text-[#54645B] hover:bg-[#F2F5F3]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              onClick={onLogout}
              className="flex w-full items-center gap-2 rounded-lg border border-[#E2E7E3] px-3 py-2.5 text-sm font-medium text-[#54645B]"
            >
              <LogOut className="h-4 w-4" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E7E3] bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#54645B] hover:bg-[#F6F7F5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#54645B] truncate">
              <span className="hidden sm:inline">Campus Mobility</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#1B241F] truncate">{PAGE_LABELS[currentPage]}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate('offer-ride')}
              className="rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B7A4B] whitespace-nowrap shrink-0"
            >
              Offer a Ride
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
