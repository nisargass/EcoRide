import { useCallback, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from './lib/api';
import { AnalyticsSummary, PageRoute, UserProfile } from './types';
import AppShell from './components/AppShell';
import LandingPage from './pages/LandingPage';
import AuthPages from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import FindRidePage from './pages/FindRidePage';
import OfferRidePage from './pages/OfferRidePage';
import RideDetailsPage from './pages/RideDetailsPage';
import BookingsPage from './pages/BookingsPage';
import HistoryPage from './pages/HistoryPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPage] = useState<PageRoute>('landing');
  const [selectedRideId, setSelectedRideId] = useState<number | null>(null);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);

  const refreshSummary = useCallback(async () => {
    try {
      const data = await apiRequest<AnalyticsSummary>('/analytics/summary');
      setSummary(data);
    } catch {
      // Ignore transient error
    }
  }, []);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  const handleAuthSuccess = (authenticatedUser: UserProfile) => {
    setUser(authenticatedUser);
    refreshSummary();
    setPage(authenticatedUser.role === 'ADMIN' ? 'admin' : 'dashboard');
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setPage('landing');
  };

  const navigate = (next: PageRoute) => {
    if (!user && next !== 'landing' && next !== 'login' && next !== 'register') {
      setPage('login');
      return;
    }
    if (next === 'admin' && user?.role !== 'ADMIN') {
      setPage('dashboard');
      return;
    }
    setPage(next);
  };

  const openRideDetails = (rideId: number) => {
    setSelectedRideId(rideId);
    setPage(user ? 'ride-details' : 'login');
  };

  if (page === 'landing') {
    return <LandingPage user={user} summary={summary} onNavigate={navigate} />;
  }

  if (page === 'login' || page === 'register') {
    return <AuthPages mode={page} onSuccess={handleAuthSuccess} onNavigate={navigate} />;
  }

  if (!user) {
    return <AuthPages mode="login" onSuccess={handleAuthSuccess} onNavigate={navigate} />;
  }

  return (
    <AppShell user={user} currentPage={page} onNavigate={navigate} onLogout={handleLogout}>
      {page === 'dashboard' && (
        <DashboardPage
          user={user}
          summary={summary}
          onRefreshSummary={refreshSummary}
          onNavigate={navigate}
          onOpenRideDetails={openRideDetails}
        />
      )}
      {page === 'find-ride' && <FindRidePage user={user} onOpenRideDetails={openRideDetails} />}
      {page === 'offer-ride' && (
        <OfferRidePage onOpenRideDetails={openRideDetails} onRefreshSummary={refreshSummary} />
      )}
      {page === 'ride-details' && (
        <RideDetailsPage rideId={selectedRideId} user={user} onNavigate={navigate} />
      )}
      {page === 'bookings' && (
        <BookingsPage onOpenRideDetails={openRideDetails} onRefreshSummary={refreshSummary} />
      )}
      {page === 'history' && <HistoryPage onOpenRideDetails={openRideDetails} />}
      {page === 'analytics' && (
        <AnalyticsPage user={user} summary={summary} onRefreshSummary={refreshSummary} />
      )}
      {page === 'profile' && <ProfilePage user={user} onUserUpdated={setUser} />}
      {page === 'admin' && user.role === 'ADMIN' && <AdminPage onRefreshSummary={refreshSummary} />}
    </AppShell>
  );
}
