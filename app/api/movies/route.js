import { NextResponse } from 'next/server';
import { getCatalog, dataMode } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
export async function GET() {
  const movies = await getCatalog();
  return NextResponse.json({ dataMode: dataMode(), count: movies.length, movies });
}
