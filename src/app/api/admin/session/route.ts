import { NextResponse } from 'next/server';
import { getAdminSessionExpiry, requireAdminApi } from '@/lib/adminAuth';

// Tells the admin pages when to sign out (see AdminSessionTimer).
export async function GET() {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json(
    { success: true, expiresAt: await getAdminSessionExpiry(), now: Date.now() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
