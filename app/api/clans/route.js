import { NextResponse } from 'next/server';

const CLAN_TAGS = [
  '#2RVLY28U9', // DeBesteVriend 2
  '#2J8PJLLU0', // DeBesteVriend 3
  '#2JRQ9UR2U', // DeBesteVriend 4
  '#2J2JRL08L', // DBV After Hours
  '#2JPQGYP0V', // DeAndereVriend2
];

const API_BASE = 'https://' + 'cocproxy.royaleapi.dev' + '/v1';

async function cocFetch(path, token) {
  try {
    const res = await fetch(API_BASE + path, {
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    const text = await res.text();
    if (!res.ok) {
      return { _status: res.status, _err: 'Status ' + res.status + ': ' + text.slice(0, 150) };
    }
    try {
      return JSON.parse(text);
    } catch (e) {
      return { _status: 500, _err: 'Geen geldige data: ' + text.slice(0, 100) };
    }
  } catch (e) {
    return { _status: 500, _err: e.message };
  }
}

async function supabaseFetch(path, options = {}) {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  try {
    const res = await fetch(url + '/rest/v1/' + path, {
      ...options,
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  } catch (e) {
    return null;
  }
}

async function saveWarToSupabase(war, tag, clanName, warType) {
  if (!war || war._status || (war.state !== 'inWar' && war.state !== 'warEnded')) return;
  const ourSide = war.clan?.tag === tag ? war.clan : war.opponent;
  const theirSide = war.clan?.tag === tag ? war.opponent : war.clan;
  if (!ourSide || !theirSide || !ourSide.members) return;

  const allMembers = [...(ourSide.members || []), ...(theirSide.members || [])];
  const memberMap = Object.fromEntries(allMembers.map((m) => [m.tag, m]));
  const warId = tag + '_' + (war.preparationStartTime || war.startTime);
  const attacksPerMember = war.attacksPerMember || (warType === 'CWL' ? 1 : 2);

  const attackRows = [];
  const defenseRows = [];
  const partRows = [];

  for (const m of ourSide.members) {
    const used = (m.attacks || []).length;
    partRows.push({
      id: warId + '_' + m.tag,
      clan_tag: tag,
      player_tag: m.tag,
      player_name: m.name,
      player_th: m.townhallLevel,
      attacks_used: used,
      attacks_allowed: attacksPerMember,
      war_end: war.endTime
        ? new Date(war.endTime.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2}).*/, '$1-$2-$3T$4:$5:$6Z')).toISOString()
        : new Date().toISOString(),
    });

    for (const atk of m.attacks || []) {
      const def = memberMap[atk.defenderTag];
      attackRows.push({
        id: warId + '_' + atk.attackerTag + '_' + atk.order,
        clan_tag: tag,
        clan_name: clanName,
        war_type: warType,
        attacker_tag: atk.attackerTag,
        attacker_name: m.name,
        attacker_th: m.townhallLevel,
        defender_th: def?.townhallLevel || m.townhallLevel,
        stars: atk.stars,
        destruction: atk.destructionPercentage,
      });
    }
  }

  for (const enemy of theirSide.members || []) {
    for (const atk of enemy.attacks || []) {
      const ourDef = memberMap[atk.defenderTag];
      if (ourDef) {
        defenseRows.push({
          id: warId + '_def_' + atk.attackerTag + '_' + atk.order,
          clan_tag: tag,
          defender_tag: ourDef.tag,
          defender_name: ourDef.name,
          defender_th: ourDef.townhallLevel,
          attacker_th: enemy.townhallLevel,
          stars: atk.stars,
          destruction: atk.destructionPercentage,
        });
      }
    }
  }

  if (partRows.length > 0) {
    await supabaseFetch('war_participations', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(partRows),
    });
  }
  if (attackRows.length > 0) {
    await supabaseFetch('war_attacks', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(attackRows),
    });
  }
  if (defenseRows.length > 0) {
    await supabaseFetch('war_defenses', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(defenseRows),
    });
  }
}

export async function GET() {
  const token = process.env.COC_API_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({ error: 'COC_API_TOKEN ontbreekt in Vercel instellingen' }, { status: 500 });
  }

  const firstCheck = await cocFetch('/clans/' + encodeURIComponent(CLAN_TAGS[0]), token);
  if (!firstCheck || firstCheck._status) {
    return NextResponse.json({ error: 'Clash API melding: ' + (firstCheck?._err || 'Onbekende fout') }, { status: 500 });
  }

  const clansData = await Promise.all(
    CLAN_TAGS.map(async (tag, idx) => {
      const encoded = encodeURIComponent(tag);
      const clan = idx === 0 ? firstCheck : await cocFetch('/clans/' + encoded, token);
      if (!clan || clan._status) return null;

      let war = await cocFetch('/clans/' + encoded + '/currentwar', token);
      let warType = 'CW';
      let cwlRounds = [];

      if (!war || war._status || war.state === 'notInWar') {
        const leagueGroup = await cocFetch('/clans/' + encoded + '/currentwar/leaguegroup', token);
        if (leagueGroup && !leagueGroup._status && leagueGroup.rounds) {
          for (let rIdx = 0; rIdx < leagueGroup.rounds.length; rIdx++) {
            const round = leagueGroup.rounds[rIdx];
            const validTags = (round.warTags || []).filter((wt) => wt !== '#0');
            for (const wt of validTags) {
              const cwlWar = await cocFetch('/clanwarleagues/wars/' + encodeURIComponent(wt), token);
              if (
                cwlWar &&
                !cwlWar._status &&
                (cwlWar.clan?.tag === tag || cwlWar.opponent?.tag === tag)
              ) {
                cwlRounds.push({ roundNumber: rIdx + 1, ...cwlWar });
                await saveWarToSupabase(cwlWar, tag, clan.name, 'CWL');
                if (cwlWar.state === 'inWar' || cwlWar.state === 'preparation') {
                  war = cwlWar;
                  warType = 'CWL';
                }
              }
            }
          }
          if ((!war || war._status || war.state === 'notInWar') && cwlRounds.length > 0) {
            war = cwlRounds[cwlRounds.length - 1];
            warType = 'CWL';
          }
        }
      } else {
        await saveWarToSupabase(war, tag, clan.name, 'CW');
      }

      return {
        ...clan,
        currentWar: war && !war._status ? war : null,
        warType,
        cwlRounds,
      };
    })
  );

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const attacks = (await supabaseFetch('war_attacks?attacked_at=gte.' + encodeURIComponent(thirtyDaysAgo) + '&select=*')) || [];
  const defenses = (await supabaseFetch('war_defenses?defended_at=gte.' + encodeURIComponent(thirtyDaysAgo) + '&select=*')) || [];
  const participations = (await supabaseFetch('war_participations?war_end=gte.' + encodeURIComponent(thirtyDaysAgo) + '&select=*')) || [];

  return NextResponse.json({
    clans: clansData.filter(Boolean),
    attacks,
    defenses,
    participations,
  });
}
