'use client';
import React, { useEffect, useState } from 'react';

const h = React.createElement;

export default function Home() {
  const [data, setData] = useState({ clans: [], attacks: [], participations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mainTab, setMainTab] = useState('STATS');
  const [selectedClan, setSelectedClan] = useState('ALL');
  const [selectedTh, setSelectedTh] = useState('ALL');

  const loadData = () => {
    setLoading(true);
    fetch('/api/clans')
      .then((res) => res.json())
      .then((resData) => {
        if (resData.error) setError(resData.error);
        else setData({ clans: resData.clans || [], attacks: resData.attacks || [], participations: resData.participations || [] });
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

    const myWars = data.participations.filter((p) => p.player_tag === member.tag);
    const used = myWars.reduce((sum, w) => sum + (w.attacks_used || 0), 0);
    const allowed = myWars.reduce((sum, w) => sum + (w.attacks_allowed || 0), 0);

    return {
      ...member,
      totalAttacks: baseAttacks.length,
      threeStars,
      hitRate,
      attacksUsed: used,
      attacksAllowed: allowed,
      missedAttacks: Math.max(0, allowed - used),
    };
  });

  const thLevels = Array.from(new Set(playerStats.map((p) => p.townHallLevel))).sort((a, b) => b - a);

  const filteredStats = playerStats
    .filter((p) => (selectedClan === 'ALL' ? true : p.clanTag === selectedClan))
    .filter((p) => (selectedTh === 'ALL' ? true : p.townHallLevel === Number(selectedTh)))
    .sort((a, b) => {
      if (b.townHallLevel !== a.townHallLevel) return b.townHallLevel - a.townHallLevel;
      return (b.hitRate ?? -1) - (a.hitRate ?? -1);
    });

  return h('div', { style: { maxWidth: '1150px', margin: '0 auto', padding: '20px' } },
    h('header', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '20px' } },
      h('div', null,
        h('h1', { style: { margin: 0, fontSize: '26px', color: '#38bdf8' } }, 'DeBesteVriend War Tracker'),
        h('p', { style: { margin: '4px 0 0', color: '#94a3b8', fontSize: '14px' } }, 'Live CW & CWL • 30-dagen 3★% • TH19 Rankings')
      ),
      h('button', {
        onClick: loadData,
        style: { backgroundColor: '#0284c7', color: 'white', border: 'none', padding: '10px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }
      }, 'Verversen & Opslaan')
    ),

    h('div', { style: { display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' } },
      [
        { id: 'STATS', label: '30-Dagen Speler Stats' },
        { id: 'TH_RANKS', label: 'Top Lijstjes per TH' },
        { id: 'LIVE_WARS', label: 'Live CW & CWL' },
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
    ),

    !loading && !error && mainTab === 'LIVE_WARS' && h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' } },
      data.clans.map((clan) => {
        const war = clan.currentWar;
        const hasWar = war && (war.state === 'inWar' || war.state === 'preparation' || war.state === 'warEnded');
        const ourSide = hasWar ? (war.clan?.tag === clan.tag ? war.clan : war.opponent) : null;
        const theirSide = hasWar ? (war.clan?.tag === clan.tag ? war.opponent : war.clan) : null;
const maxAttacks = war?.attacksPerMember || (clan.warType === 'CWL' ? 1 : 2);
const openMembers = ourSide?.members?.filter((m) => (m.attacks || []).length < maxAttacks) || [];
const statusText = war?.state === 'inWar' ? 'BEZIG' : (war?.state === 'preparation' ? 'VOORBEREIDING' : 'AFGELOPEN');
return h('div', { key: clan.tag, style: { backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155', padding: '16px' } },
h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' } },
h('h3', { style: { margin: 0 } }, clan.name),
hasWar && h('span', { style: { backgroundColor: clan.warType === 'CWL' ? '#d97706' : '#0284c7', padding: '3px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' } },
clan.warType + ' • ' + statusText
)
),
!hasWar
? h('p', { style: { color: '#94a3b8', fontSize: '14px' } }, 'Geen actieve war of war-log staat op privé.')
: h('div', null,
h('div', { style: { backgroundColor: '#0f172a', padding: '12px', borderRadius: '8px', marginBottom: '12px' } },
h('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '15px' } },
h('span', null, ourSide.name),
h('span', { style: { color: '#fbbf24' } }, ourSide.stars + ' ★ (' + (ourSide.destructionPercentage?.toFixed(1) || '0') + '%)')
),
h('div', { style: { display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '14px', marginTop: '4px' } },
h('span', null, 'vs ' + theirSide.name),
h('span', null, theirSide.stars + ' ★ (' + (theirSide.destructionPercentage?.toFixed(1) || '0') + '%)')
)
),
war.state === 'inWar' && h('div', null,
h('div', { style: { fontSize: '13px', color: '#f87171', fontWeight: 'bold', marginBottom: '6px' } }, 'Nog aan te vallen (' + openMembers.length + ' spelers):'),
h('div', { style: { fontSize: '13px', color: '#cbd5e1', maxHeight: '140px', overflowY: 'auto' } },
openMembers.length === 0
? 'Iedereen heeft aangevallen! 🎉'
: openMembers.map((m) =>
h('div', { key: m.tag, style: { display: 'flex', justifyContent: 'space-between', padding: '3px 0' } },
h('span', null, m.name + ' (TH' + m.townhallLevel + ')'),
h('span', null, (m.attacks || []).length + '/' + maxAttacks)
)
)
)
)
)
);
})
)
);
}
