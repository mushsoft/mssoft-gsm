import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/adminAuth';
import { prisma } from '@/lib/prisma';
import { parseUnlockServiceInput, UnlockServiceValidationError } from '@/lib/validateUnlockService';

export async function GET() {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const services = await prisma.unlockService.findMany({ orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] });
  return NextResponse.json({ success: true, services });
}

export async function POST(req: Request) {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  let input: ReturnType<typeof parseUnlockServiceInput>;
  try {
    input = parseUnlockServiceInput(await req.json());
  } catch (error) {
    const message = error instanceof UnlockServiceValidationError ? error.message : 'Malformed request body';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
  try {
    const service = await prisma.unlockService.create({ data: input });
    return NextResponse.json({ success: true, service });
  } catch (error) {
    console.error('Failed to create unlock service', error);
    return NextResponse.json({ success: false, error: 'Unable to create service' }, { status: 500 });
  }
}
