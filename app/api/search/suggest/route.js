import { NextResponse } from 'next/server';
import { searchSuggestions } from '@/lib/catalog';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const q = new URL(req.url).searchParams.get('q') || '';
  const suggestions = await searchSuggestions(q).catch(() => []);
  return NextResponse.json({ suggestions });
}
