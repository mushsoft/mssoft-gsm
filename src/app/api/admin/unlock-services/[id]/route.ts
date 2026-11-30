import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/adminAuth';
import { prisma } from '@/lib/prisma';
import { parseUnlockServiceInput, UnlockServiceValidationError } from '@/lib/validateUnlockService';

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && (error as { code: string }).code === 'P2025';
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  let input: ReturnType<typeof parseUnlockServiceInput>;
  try {
    input = parseUnlockServiceInput(await req.json());
  } catch (error) {
    const message = error instanceof UnlockServiceValidationError ? error.message : 'Malformed request body';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
  try {
    const service = await prisma.unlockService.update({ where: { id }, data: input });
    return NextResponse.json({ success: true, service });
  } catch (error) {
    if (isNotFound(error)) return NextResponse.json({ success: false, error: 'Service not found' }, { status: 404 });
    console.error('Failed to update unlock service', { id, error });
    return NextResponse.json({ success: false, error: 'Unable to update service' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  try {
    await prisma.unlockService.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (isNotFound(error)) return NextResponse.json({ success: false, error: 'Service not found' }, { status: 404 });
    console.error('Failed to delete unlock service', { id, error });
    return NextResponse.json({ success: false, error: 'Unable to delete service' }, { status: 500 });
  }
}
