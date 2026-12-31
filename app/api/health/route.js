import { NextResponse } from 'next/server';
import { dataMode } from '@/lib/catalog';
import { persistenceMode, store } from '@/lib/store';
export const dynamic = 'force-dynamic';
export async function GET() {
  return NextResponse.json({ ok: true, service: 'movie-discovery-website', dataMode: dataMode(), persistence: persistenceMode(), lastUpdated: store.lastUpdated });
}
