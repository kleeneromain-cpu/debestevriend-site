import { NextResponse } from 'next/server';

const CLAN_TAGS = [
  '#2RVLY28U9', // DeBesteVriend 2
  '#2J8PJLLU0', // DeBesteVriend 3
  '#2JRQ9UR2U', // DeBesteVriend 4
  '#2J2JRL08L', // DBV After Hours
  '#2JPQGYP0V', // DeAndereVriend2
];

export async function GET() {
  const token = process.env.COC_API_TOKEN;
  if (!token) {
    return NextResponse.json({ error: 'API Token ontbreekt in Vercel instellingen' }, { status: 500 });
  }

  try {
    const firstTag = encodeURIComponent(CLAN_TAGS[0]);
    const testRes = await fetch(`https://royaleapi.dev{firstTag}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    if (!testRes.ok) {
      const errText = await testRes.text();
      return NextResponse.json(
        { error: `API Fout (${testRes.status}): ${errText}` },
        { status: 500 }
      );
    }

    const results = await Promise.all(
      CLAN_TAGS.map(async (tag) => {
        const encodedTag = encodeURIComponent(tag);
        const res = await fetch(`https://royaleapi.dev{encodedTag}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          next: { revalidate: 60 },
        });
        if (!res.ok) return null;
        return res.json();
      })
    );

    const validClans = results.filter(Boolean);
    return NextResponse.json({ clans: validClans });
  } catch (err) {
    return NextResponse.json({ error: `Verbindingsfout: ${err.message}` }, { status: 500 });
  }
}

