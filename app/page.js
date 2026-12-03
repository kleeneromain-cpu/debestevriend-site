'use client';
import { useEffect, useState } from 'react';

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

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', padding: '20px' }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '26px', color: '#38bdf8' }}>DeBesteVriend War Tracker</h1>
          <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: '14px' }}>Live CW & CWL • 30-dagen 3★% • TH19 Rankings</p>
        </div>
        <button
          onClick={loadData}
          style={{ backgroundColor: '#0284c7', color: 'white', border: 'none', padding: '10px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          Verversen & Opslaan
        </button>
      </header>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {[
          { id: 'STATS', label: '30-Dagen Speler Stats' },
          { id: 'TH_RANKS', label: 'Top Lijstjes per TH' },
          { id: 'LIVE_WARS', label: 'Live CW & CWL' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setMainTab(tab.id)}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '15px',
              backgroundColor: mainTab === tab.id ? '#38bdf8' : '#1e293b',
              color: mainTab === tab.id ? '#0f172a' : '#f8fafc',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <p style={{ textAlign: 'center', fontSize: '18px', padding: '40px' }}>Live clan- & war-gegevens ophalen...</p>}
      {error && <p style={{ color: '#f87171', backgroundColor: '#450a0a', padding: '12px', borderRadius: '8px' }}>{error}</p>}

      {!loading && !error && mainTab === 'STATS' && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
            <button
              onClick={() => setSelectedClan('ALL')}
              style={{ padding: '7px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: selectedClan === 'ALL' ? '#0284c7' : '#1e293b', color: 'white', fontWeight: 'bold' }}
            >
              Alle Clans ({allMembers.length})
            </button>
            {data.clans.map((c) => (
              <button
                key={c.tag}
                onClick={() => setSelectedClan(c.tag)}
                style={{ padding: '7px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: selectedClan === c.tag ? '#0284c7' : '#1e293b', color: 'white' }}
              >
                {c.name}
              </button>
            ))}
            <select
              value={selectedTh}
              onChange={(e) => setSelectedTh(e.target.value)}
              style={{ padding: '7px 12px', borderRadius: '6px', backgroundColor: '#1e293b', color: 'white', border: '1px solid #334155' }}
            >
              <option value="ALL">Alle Town Halls</option>
              {thLevels.map((th) => (
                <option key={th} value={th}>TH {th}</option>
              ))}
            </select>
          </div>

          <div style={{ overflowX: 'auto', backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '13px' }}>
                  <th style={{ padding: '12px' }}>#</th>
                  <th style={{ padding: '12px' }}>Speler</th>
                  <th style={{ padding: '12px' }}>Clan</th>
                  <th style={{ padding: '12px' }}>TH</th>
                  <th style={{ padding: '12px' }}>3★ Hitrate (30d)</th>
                  <th style={{ padding: '12px' }}>Aanvallen (30d)</th>
                </tr>
              </thead>
              <tbody>
                {filteredStats.map((p, idx) => (
                  <tr key={p.tag} style={{ borderBottom: '1px solid #0f172a' }}>
                    <td style={{ padding: '12px', color: '#94a3b8' }}>{idx + 1}</td>
                    <td style={{ padding: '12px', fontWeight: 'bold' }}>{p.name}</td>
                    <td style={{ padding: '12px', color: '#cbd5e1', fontSize: '14px' }}>{p.clanName}</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{ backgroundColor: p.townHallLevel >= 19 ? '#7c3aed' : '#334155', padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' }}>
                        TH {p.townHallLevel}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontWeight: 'bold', color: p.hitRate === null ? '#64748b' : p.hitRate >= 60 ? '#4ade80' : '#fbbf24' }}>
                      {p.hitRate !== null ? `${p.hitRate}% (${p.threeStars}/${p.totalAttacks})` : 'Nog geen data'}
                    </td>
                    <td style={{ padding: '12px' }}>
                      {p.attacksAllowed > 0 ? (
                        <span style={{ color: p.missedAttacks > 0 ? '#f87171' : '#4ade80', fontWeight: 'bold' }}>
                          {p.attacksUsed}/{p.attacksAllowed} {p.missedAttacks > 0 ? `(${p.missedAttacks} gemist)` : '✓'}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b' }}>-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!loading && !error && mainTab === 'TH_RANKS' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
          {thLevels.map((th) => {
            const topPlayers = playerStats
              .filter((p) => p.townHallLevel === th)
              .sort((a, b) => (b.hitRate ?? -1) - (a.hitRate ?? -1) || b.threeStars - a.threeStars)
              .slice(0, 10);

            return (
              <div key={th} style={{ backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155', padding: '16px' }}>
                <h2 style={{ margin: '0 0 12px', fontSize: '18px', color: th >= 19 ? '#c084fc' : '#38bdf8' }}>
                  Top 10 — Town Hall {th}
                </h2>
                {topPlayers.map((p, i) => (
                  <div key={p.tag} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #0f172a', fontSize: '14px' }}>
                    <div>
                      <span style={{ color: '#94a3b8', marginRight: '8px' }}>{i + 1}.</span>
                      <strong>{p.name}</strong>
                      <span style={{ color: '#64748b', fontSize: '12px', marginLeft: '6px' }}>({p.clanName})</span>
                    </div>
                    <div style={{ fontWeight: 'bold', color: p.hitRate !== null ? '#4ade80' : '#64748b' }}>
                      {p.hitRate !== null ? `${p.hitRate}%` : '-'}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
