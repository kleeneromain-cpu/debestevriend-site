'use client';
import React, { useEffect, useState } from 'react';

const h = React.createElement;

export default function Home() {
  const [data, setData] = useState({ clans: [], attacks: [], defenses: [], participations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mainTab, setMainTab] = useState('LIVE_WARS');
  const [selectedClan, setSelectedClan] = useState('ALL');
  const [selectedTh, setSelectedTh] = useState('ALL');
  const [plannerClanTag, setPlannerClanTag] = useState('#2RVLY28U9');
  const [selectedRoundIdx, setSelectedRoundIdx] = useState(null);
  const [customOrder, setCustomOrder] = useState({});

  const loadData = () => {
    setLoading(true);
    fetch('/api/clans')
      .then((res) => res.json())
      .then((resData) => {
        if (resData.error) setError(resData.error);
        else {
          setData({
            clans: resData.clans || [],
            attacks: resData.attacks || [],
            defenses: resData.defenses || [],
            participations: resData.participations || [],
          });
          if (resData.clans?.length > 0 && !plannerClanTag) {
            setPlannerClanTag(resData.clans[0].tag);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        setError('Kon gegevens niet laden.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const allMembers = data.clans.flatMap((clan) =>
    (clan.memberList || []).map((m) => ({
      ...m,
      clanName: clan.name,
      clanTag: clan.tag,
    }))
  );

  const playerStats = allMembers.map((member) => {
    const myAttacks = data.attacks.filter((a) => a.attacker_tag === member.tag);
    const sameOrHigherAttacks = myAttacks.filter((a) => a.defender_th >= a.attacker_th);
    const baseAttacks = sameOrHigherAttacks.length > 0 ? sameOrHigherAttacks : myAttacks;
    const threeStars = baseAttacks.filter((a) => a.stars === 3).length;
    const hitRate = baseAttacks.length > 0 ? Math.round((threeStars / baseAttacks.length) * 100) : null;

    const myDefenses = data.defenses.filter((d) => d.defender_tag === member.tag && d.attacker_th <= d.defender_th);
    const allMyDefenses = myDefenses.length > 0 ? myDefenses : data.defenses.filter((d) => d.defender_tag === member.tag);
    const triplesConceded = allMyDefenses.filter((d) => d.stars === 3).length;
    const defenseHoldRate = allMyDefenses.length > 0 ? Math.round(((allMyDefenses.length - triplesConceded) / allMyDefenses.length) * 100) : null;

    const myWars = data.participations.filter((p) => p.player_tag === member.tag);
    const used = myWars.reduce((sum, w) => sum + (w.attacks_used || 0), 0);
    const allowed = myWars.reduce((sum, w) => sum + (w.attacks_allowed || 0), 0);

    const rating = member.townHallLevel * 140 + (hitRate !== null ? hitRate * 2 : 100);

    return {
      ...member,
      totalAttacks: baseAttacks.length,
      threeStars,
      hitRate,
      defenseTotal: allMyDefenses.length,
      triplesConceded,
      defenseHoldRate,
      rating,
      attacksUsed: used,
      attacksAllowed: allowed,
      missedAttacks: Math.max(0, allowed - used),
    };
  });

  const statsByTag = Object.fromEntries(playerStats.map((p) => [p.tag, p]));
  const thLevels = Array.from(new Set(playerStats.map((p) => p.townHallLevel))).sort((a, b) => b - a);

  const filteredStats = playerStats
    .filter((p) => (selectedClan === 'ALL' ? true : p.clanTag === selectedClan))
    .filter((p) => (selectedTh === 'ALL' ? true : p.townHallLevel === Number(selectedTh)))
    .sort((a, b) => {
      if (b.townHallLevel !== a.townHallLevel) return b.townHallLevel - a.townHallLevel;
      return (b.hitRate ?? -1) - (a.hitRate ?? -1);
    });

  const activeClan = data.clans.find((c) => c.tag === plannerClanTag) || data.clans[0];
  const rounds = activeClan?.cwlRounds || [];
  const activeWar =
    rounds.length > 0
      ? rounds[selectedRoundIdx !== null && rounds[selectedRoundIdx] ? selectedRoundIdx : rounds.length - 1]
      : activeClan?.currentWar;

  const hasWar = activeWar && (activeWar.state === 'inWar' || activeWar.state === 'preparation' || activeWar.state === 'warEnded');
  const ourSide = hasWar ? (activeWar.clan?.tag === activeClan.tag ? activeWar.clan : activeWar.opponent) : null;
  const theirSide = hasWar ? (activeWar.clan?.tag === activeClan.tag ? activeWar.opponent : activeWar.clan) : null;

  const warKey = activeClan ? activeClan.tag + '_' + (activeWar?.preparationStartTime || 'cw') : '';

  const enemyRoster = theirSide?.members
    ? [...theirSide.members].sort((a, b) => a.mapPosition - b.mapPosition)
    : [];

  const defaultOurRoster = ourSide?.members
    ? [...ourSide.members]
        .map((m) => {
          const st = statsByTag[m.tag];
          const rating = st ? st.rating : m.townhallLevel * 140 + 100;
          return { ...m, rating, hitRate: st?.hitRate ?? null };
        })
        .sort((a, b) => b.rating - a.rating || a.mapPosition - b.mapPosition)
    : [];

  const orderedOurRoster = (() => {
    const savedTags = customOrder[warKey];
    if (!savedTags || savedTags.length !== defaultOurRoster.length) return defaultOurRoster;
    const byTag = Object.fromEntries(defaultOurRoster.map((m) => [m.tag, m]));
    const mapped = savedTags.map((t) => byTag[t]).filter(Boolean);
    return mapped.length === defaultOurRoster.length ? mapped : defaultOurRoster;
  })();

  const movePlayer = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= orderedOurRoster.length) return;
    const next = [...orderedOurRoster];
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    setCustomOrder({ ...customOrder, [warKey]: next.map((m) => m.tag) });
  };

  const resetOrder = () => {
    const copy = { ...customOrder };
    delete copy[warKey];
    setCustomOrder(copy);
  };

  return h('div', { style: { maxWidth: '1150px', margin: '0 auto', padding: '20px' } },
    h('header', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '20px' } },
      h('div', null,
        h('h1', { style: { margin: 0, fontSize: '26px', color: '#38bdf8' } }, 'DeBesteVriend War Tracker'),
        h('p', { style: { margin: '4px 0 0', color: '#94a3b8', fontSize: '14px' } }, 'CW & CWL Planner • 30-dagen 3★% & Verdediging • TH19 Rankings')
      ),
      h('button', {
        onClick: loadData,
        style: { backgroundColor: '#0284c7', color: 'white', border: 'none', padding: '10px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }
      }, 'Verversen & Opslaan')
    ),

    h('div', { style: { display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' } },
      [
        { id: 'LIVE_WARS', label: 'CW & CWL Planner' },
        { id: 'STATS', label: '30-Dagen Speler Stats' },
        { id: 'TH_RANKS', label: 'Top Lijstjes per TH' },
      ].map((tab) =>
        h('button', {
          key: tab.id,
          onClick: () => setMainTab(tab.id),
          style: {
            padding: '10px 18px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '15px',
            backgroundColor: mainTab === tab.id ? '#38bdf8' : '#1e293b',
            color: mainTab === tab.id ? '#0f172a' : '#f8fafc',
          }
        }, tab.label)
      )
    ),

    loading && h('p', { style: { textAlign: 'center', fontSize: '18px', padding: '40px' } }, 'Live clan- & war-gegevens ophalen...'),
    error && h('p', { style: { color: '#f87171', backgroundColor: '#450a0a', padding: '12px', borderRadius: '8px' } }, error),

    !loading && !error && mainTab === 'LIVE_WARS' && h('div', null,
      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' } },
        data.clans.map((c) =>
          h('button', {
            key: c.tag,
            onClick: () => {
              setPlannerClanTag(c.tag);
              setSelectedRoundIdx(null);
            },
            style: {
              padding: '9px 14px',
              borderRadius: '8px',
              border: plannerClanTag === c.tag ? '2px solid #38bdf8' : '1px solid #334155',
              cursor: 'pointer',
              backgroundColor: plannerClanTag === c.tag ? '#1e3a8a' : '#1e293b',
              color: 'white',
              fontWeight: 'bold',
            }
          }, c.name)
        )
      ),

      rounds.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' } },
        rounds.map((r, idx) => {
          const rOur = r.clan?.tag === activeClan.tag ? r.clan : r.opponent;
          const rTheir = r.clan?.tag === activeClan.tag ? r.opponent : r.clan;
          const isSelected = (selectedRoundIdx !== null ? selectedRoundIdx : rounds.length - 1) === idx;
          return h('div', {
            key: idx,
            onClick: () => setSelectedRoundIdx(idx),
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: isSelected ? '#1e3a8a' : '#1e293b',
              border: isSelected ? '1px solid #38bdf8' : '1px solid #334155',
              padding: '12px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
            }
          },
            h('div', null,
              h('strong', null, 'Ronde ' + r.roundNumber + ' '),
              h('span', { style: { color: '#cbd5e1' } }, rTheir?.name || 'Onbekend'),
              h('span', { style: { color: '#64748b', fontSize: '12px', marginLeft: '6px' } }, '(' + (rTheir?.tag || '') + ')')
            ),
h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
h('span', { style: { fontWeight: 'bold' } }, (rOur?.stars || 0) + ' - ' + (rTheir?.stars || 0)),
h('span', { style: { color: '#94a3b8', fontSize: '13px' } }, (rOur?.destructionPercentage?.toFixed(1) || '0.0') + '% • ' + (rTheir?.destructionPercentage?.toFixed(1) || '0.0') + '%'),
h('span', { style: { backgroundColor: '#0f172a', border: '1px solid #334155', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 'bold', color: '#38bdf8' } },
r.state === 'inWar' ? 'BEZIG' : r.state === 'preparation' ? 'VOORBEREIDING' : 'AFGELOPEN'
)
)
);
})
),
!hasWar
? h('div', { style: { backgroundColor: '#1e293b', padding: '24px', borderRadius: '10px', color: '#94a3b8' } }, 'Geen actieve war of war-log staat op privé.')
: h('div', { style: { backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155', padding: '16px' } },
h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' } },
h('div', null,
h('h2', { style: { margin: 0, fontSize: '19px', color: '#fbbf24' } }, '⚔️ Match-ups & Aanvalsplanning'),
h('p', { style: { margin: '4px 0 0', fontSize: '13px', color: '#94a3b8' } },
ourSide.name + ' (' + ourSide.stars + '★) vs ' + theirSide.name + ' (' + theirSide.stars + '★) — Gerangschikt op War Rating (TH + 3★%). Gebruik ▲ ▼ om spelers te wisselen.'
)
),
h('button', {
onClick: resetOrder,
style: { backgroundColor: '#334155', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }
}, 'Reset Ranking')
),
h('div', { style: { overflowX: 'auto' } },
h('table', { style: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' } },
h('thead', null,
h('tr', { style: { borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '12px' } },
h('th', { style: { padding: '10px' } }, 'Wissel'),
h('th', { style: { padding: '10px' } }, '#'),
h('th', { style: { padding: '10px' } }, 'Onze Speler'),
h('th', { style: { padding: '10px' } }, 'Rating'),
h('th', { style: { padding: '10px' } }, 'TH'),
h('th', { style: { padding: '10px', borderLeft: '2px solid #334155' } }, 'Doel #'),
h('th', { style: { padding: '10px' } }, 'Tegenstander'),
h('th', { style: { padding: '10px' } }, 'TH')
)
),
h('tbody', null,
orderedOurRoster.map((player, idx) => {
const target = enemyRoster[idx];
return h('tr', { key: player.tag, style: { borderBottom: '1px solid #0f172a' } },
h('td', { style: { padding: '8px 10px', whiteSpace: 'nowrap' } },
h('button', {
onClick: () => movePlayer(idx, -1),
disabled: idx === 0,
style: { backgroundColor: '#0f172a', color: idx === 0 ? '#334155' : 'white', border: '1px solid #334155', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', marginRight: '4px' }
}, '▲'),
h('button', {
onClick: () => movePlayer(idx, 1),
disabled: idx === orderedOurRoster.length - 1,
style: { backgroundColor: '#0f172a', color: idx === orderedOurRoster.length - 1 ? '#334155' : 'white', border: '1px solid #334155', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer' }
}, '▼')
),
h('td', { style: { padding: '10px', color: '#94a3b8', fontWeight: 'bold' } }, idx + 1),
h('td', { style: { padding: '10px' } },
h('div', { style: { fontWeight: 'bold' } }, player.name),
h('div', { style: { fontSize: '11px', color: '#64748b' } }, player.tag + (player.hitRate !== null ? ' • ' + player.hitRate + '% 3★' : ''))
),
h('td', { style: { padding: '10px', fontWeight: 'bold', color: '#38bdf8' } }, player.rating),
h('td', { style: { padding: '10px' } },
h('span', { style: { backgroundColor: player.townhallLevel >= 19 ? '#7c3aed' : '#334155', padding: '3px 7px', borderRadius: '5px', fontSize: '12px', fontWeight: 'bold' } }, 'TH' + player.townhallLevel)
),
h('td', { style: { padding: '10px', borderLeft: '2px solid #334155', color: '#fbbf24', fontWeight: 'bold' } }, target ? '#' + target.mapPosition : '-'),
h('td', { style: { padding: '10px' } },
target
? h('div', null,
h('div', { style: { fontWeight: 'bold' } }, target.name),
h('div', { style: { fontSize: '11px', color: '#64748b' } }, target.tag)
)
: '-'
),
h('td', { style: { padding: '10px' } },
target
? h('span', { style: { backgroundColor: target.townhallLevel >= 19 ? '#7c3aed' : '#334155', padding: '3px 7px', borderRadius: '5px', fontSize: '12px', fontWeight: 'bold' } }, 'TH' + target.townhallLevel)
: '-'
)
);
})
)
)
)
)
),
!loading && !error && mainTab === 'STATS' && h('div', null,
h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' } },
h('button', {
onClick: () => setSelectedClan('ALL'),
style: { padding: '7px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: selectedClan === 'ALL' ? '#0284c7' : '#1e293b', color: 'white', fontWeight: 'bold' }
}, 'Alle Clans (' + allMembers.length + ')'),
...data.clans.map((c) =>
h('button', {
key: c.tag,
onClick: () => setSelectedClan(c.tag),
style: { padding: '7px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: selectedClan === c.tag ? '#0284c7' : '#1e293b', color: 'white' }
}, c.name)
),
h('select', {
value: selectedTh,
onChange: (e) => setSelectedTh(e.target.value),
style: { padding: '7px 12px', borderRadius: '6px', backgroundColor: '#1e293b', color: 'white', border: '1px solid #334155' }
},
h('option', { value: 'ALL' }, 'Alle Town Halls'),
...thLevels.map((th) => h('option', { key: th, value: th }, 'TH ' + th))
)
),
h('div', { style: { overflowX: 'auto', backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155' } },
h('table', { style: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' } },
h('thead', null,
h('tr', { style: { borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '13px' } },
h('th', { style: { padding: '12px' } }, '#'),
h('th', { style: { padding: '12px' } }, 'Speler'),
h('th', { style: { padding: '12px' } }, 'Clan'),
h('th', { style: { padding: '12px' } }, 'TH'),
h('th', { style: { padding: '12px' } }, '3★ Hitrate (30d)'),
h('th', { style: { padding: '12px' } }, 'Verdediging (Standgehouden)'),
h('th', { style: { padding: '12px' } }, 'Aanvallen (30d)')
)
),
h('tbody', null,
filteredStats.map((p, idx) =>
h('tr', { key: p.tag, style: { borderBottom: '1px solid #0f172a' } },
h('td', { style: { padding: '12px', color: '#94a3b8' } }, idx + 1),
h('td', { style: { padding: '12px', fontWeight: 'bold' } }, p.name),
h('td', { style: { padding: '12px', color: '#cbd5e1', fontSize: '14px' } }, p.clanName),
h('td', { style: { padding: '12px' } },
h('span', { style: { backgroundColor: p.townHallLevel >= 19 ? '#7c3aed' : '#334155', padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' } }, 'TH ' + p.townHallLevel)
),
h('td', { style: { padding: '12px', fontWeight: 'bold', color: p.hitRate === null ? '#64748b' : p.hitRate >= 60 ? '#4ade80' : '#fbbf24' } },
p.hitRate !== null ? (p.hitRate + '% (' + p.threeStars + '/' + p.totalAttacks + ')') : 'Nog geen data'
),
h('td', { style: { padding: '12px', fontWeight: 'bold', color: p.defenseHoldRate === null ? '#64748b' : p.defenseHoldRate >= 50 ? '#4ade80' : '#f87171' } },
p.defenseHoldRate !== null ? (p.defenseHoldRate + '% (' + (p.defenseTotal - p.triplesConceded) + '/' + p.defenseTotal + ' geen 3★)') : 'Nog geen data'
),
h('td', { style: { padding: '12px' } },
p.attacksAllowed > 0
? h('span', { style: { color: p.missedAttacks > 0 ? '#f87171' : '#4ade80', fontWeight: 'bold' } },
p.attacksUsed + '/' + p.attacksAllowed + (p.missedAttacks > 0 ? ' (' + p.missedAttacks + ' gemist)' : ' ✓')
)
: h('span', { style: { color: '#64748b' } }, '-')
)
)
)
)
)
)
),
!loading && !error && mainTab === 'TH_RANKS' && h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' } },
thLevels.map((th) => {
const topPlayers = playerStats
.filter((p) => p.townHallLevel === th)
.sort((a, b) => (b.hitRate ?? -1) - (a.hitRate ?? -1) || b.threeStars - a.threeStars)
.slice(0, 10);
return h('div', { key: th, style: { backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155', padding: '16px' } },
h('h2', { style: { margin: '0 0 12px', fontSize: '18px', color: th >= 19 ? '#c084fc' : '#38bdf8' } }, 'Top 10 — Town Hall ' + th),
topPlayers.map((p, i) =>
h('div', { key: p.tag, style: { display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #0f172a', fontSize: '14px' } },
h('div', null,
h('span', { style: { color: '#94a3b8', marginRight: '8px' } }, (i + 1) + '.'),
h('strong', null, p.name),
h('span', { style: { color: '#64748b', fontSize: '12px', marginLeft: '6px' } }, '(' + p.clanName + ')')
),
h('div', { style: { fontWeight: 'bold', color: p.hitRate !== null ? '#4ade80' : '#64748b' } }, p.hitRate !== null ? (p.hitRate + '%') : '-')
)
)
);
})
)
);
}
