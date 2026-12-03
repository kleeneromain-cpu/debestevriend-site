import { NextResponse } from 'next/server';

const CLAN_TAGS = [
  '#2RVLY28U9', // DeBesteVriend 2
  '#2J8PJLLU0', // DeBesteVriend 3
  '#2JRQ9UR2U', // DeBesteVriend 4
  '#2J2JRL08L', // DBV After Hours
  '#2JPQGYP0V', // DeAndereVriend2
];

const BASE_URLS = [
  'https://proxy.royaleapi.dev/v1',
  'https://cocproxy.royaleapi.dev/v1',
  'https://clashofclans.com',
];

async function fetchClan(tag, token) {
  const encodedTag = encodeURIComponent(tag);
  let lastError = '';

  for (const base of BASE_URLS) {
    try {
      const res = await fetch(`${base}/clans/${encodedTag}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
      if (res.ok) {
        return { data: await res.json() };
      }
      const txt = await res.text();
      lastError = `${base} -> Status ${res.status}: ${txt}`;
    } catch (e) {
      lastError = `${base} -> ${e.cause?.message || e.message}`;
    }
  }
  return { error: lastError };
}

export async function GET() {
  const token = process.env.COC_API_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({ error: 'API Token ontbreekt in Vercel instellingen' }, { status: 500 });
  }

  const first = await fetchClan(CLAN_TAGS[0], token);
  if (first.error) {
    return NextResponse.json({ error: `Fout bij ophalen: ${first.error}` }, { status: 500 });
  }

  const rest = await Promise.all(
    CLAN_TAGS.slice(1).map((tag) => fetchClan(tag, token))
  );

  const validClans = [first, ...rest].map((r) => r.data).filter(Boolean);
  return NextResponse.json({ clans: validClans });
}
