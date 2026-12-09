import type { Metadata } from 'next';
import AdminSessionTimer from '@/components/admin/AdminSessionTimer';
import AdminAssistant from '@/components/admin/AdminAssistant';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AdminSessionTimer />
      <AdminAssistant />
    </>
  );
}
