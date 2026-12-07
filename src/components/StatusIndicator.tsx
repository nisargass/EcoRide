import { CheckCircle2, Clock, XCircle, Ban, Navigation } from 'lucide-react';

export default function StatusIndicator({ status }: { status: string }) {
  const normalized = (status || '').toUpperCase();

  if (normalized === 'APPROVED' || normalized === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B7A4B]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{normalized === 'ACTIVE' ? 'Active' : 'Approved'}</span>
      </span>
    );
  }
  if (normalized === 'COMPLETED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#113C2A]">
        <Navigation className="h-3.5 w-3.5 shrink-0" />
        <span>Completed</span>
      </span>
    );
  }
  if (normalized === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>Pending</span>
      </span>
    );
  }
  if (normalized === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
      <Ban className="h-3.5 w-3.5 shrink-0" />
      <span>{normalized === 'CANCELLED' ? 'Cancelled' : status}</span>
    </span>
  );
}
