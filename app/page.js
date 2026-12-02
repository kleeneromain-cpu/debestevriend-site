'use client';
import { useEffect, useState } from 'react';

export default function Home() {
  const [clans, setClans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTab, setSelectedTab] = useState('ALL');
  const [selectedTh, setSelectedTh] = useState('ALL');

  useEffect(() => {
    fetch('/api/clans')
      .then((res) => res.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setClans(data.clans || []);
        setLoading(false);
      })
      .catch(() => {
        setError('Kon de gegevens niet laden.');
        setLoading(false);
      });
  }, []);

  const allPlayers = clans.flatMap((clan) =>
    (clan.memberList || []).map((m) => ({
      ...m,
      clanName: clan.name,
      clanTag: clan.tag,
    }))
  );

  const thLevels = Array.from(new Set(allPlayers.map((p) => p.townHallLevel))).sort((a, b) => b - a);

  const filteredPlayers = allPlayers
    .filter((p) => (selectedTab === 'ALL' ? true : p.clanTag === selectedTab))
    .filter((p) => (selectedTh === 'ALL' ? true : p.townHallLevel === Number(selectedTh)))
    .sort((a, b) => b.trophies - a.trophies);

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '20px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '26px', color: '#38bdf8' }}>DeBesteVriend Clan Tracker</h1>
          <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: '14px' }}>Live ranglijsten & TH19 overzicht</p>
        </div>
        <button
          onClick={() => window.location.reload()}
          style={{ backgroundColor: '#0284c7', color: 'white', border: 'none', padding: '10px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          Verversen
        </button>
      </header>

      {loading && <p style={{ textAlign: 'center', fontSize: '18px' }}>Live clan-gegevens ophalen...</p>}
      {error && <p style={{ color: '#f87171', backgroundColor: '#450a0a', padding: '12px', borderRadius: '8px' }}>{error}</p>}

      {!loading && !error && (
        <>
          {/* Clan Kaarten */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', marginBottom: '24px' }}>
            {clans.map((clan) => (
              <div
                key={clan.tag}
                onClick={() => setSelectedTab(selectedTab === clan.tag ? 'ALL' : clan.tag)}
                style={{
                  backgroundColor: selectedTab === clan.tag ? '#1e3a8a' : '#1e293b',
                  border: selectedTab === clan.tag ? '2px solid #38bdf8' : '1px solid #334155',
                  padding: '14px',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{clan.name}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>{clan.tag}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                  <span>Leden: <strong>{clan.members}/50</strong></span>
                  <span>Lvl <strong>{clan.clanLevel}</strong></span>
                </div>
                <div style={{ fontSize: '13px', color: '#fbbf24', marginTop: '6px' }}>
                  War League: {clan.warLeague?.name || 'Onbekend'}
                </div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', alignItems: 'center' }}>
            <button
              onClick={() => setSelectedTab('ALL')}
              style={{
                padding: '8px 14px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: selectedTab === 'ALL' ? '#38bdf8' : '#1e293b',
                color: selectedTab === 'ALL' ? '#0f172a' : '#f8fafc',
                fontWeight: 'bold',
              }}
            >
              Alle Clans ({allPlayers.length})
            </button>

            <select
              value={selectedTh}
              onChange={(e) => setSelectedTh(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', backgroundColor: '#1e293b', color: 'white', border: '1px solid #334155' }}
            >
              <option value="ALL">Alle Town Halls</option>
              {thLevels.map((th) => (
                <option key={th} value={th}>Town Hall {th}</option>
              ))}
            </select>
          </div>

          {/* Spelers Tabel */}
          <div style={{ overflowX: 'auto', backgroundColor: '#1e293b', borderRadius: '10px', border: '1px solid #334155' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '13px' }}>
                  <th style={{ padding: '12px' }}>#</th>
                  <th style={{ padding: '12px' }}>Speler</th>
                  <th style={{ padding: '12px' }}>Clan</th>
                  <th style={{ padding: '12px' }}>TH</th>
                  <th style={{ padding: '12px' }}>Trofeeën</th>
                  <th style={{ padding: '12px' }}>Donaties</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlayers.map((player, index) => (
                  <tr key={player.tag} style={{ borderBottom: '1px solid #0f172a' }}>
                    <td style={{ padding: '12px', color: '#94a3b8' }}>{index + 1}</td>
                    <td style={{ padding: '12px', fontWeight: 'bold' }}>
                      {player.name}
                      <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 'normal' }}>{player.role}</span>
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#cbd5e1' }}>{player.clanName}</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{ backgroundColor: player.townHallLevel >= 19 ? '#7c3aed' : '#334155', padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' }}>
                        TH {player.townHallLevel}
                      </span>
                    </td>
                    <td style={{ padding: '12px', color: '#fbbf24', fontWeight: 'bold' }}>{player.trophies}</td>
                    <td style={{ padding: '12px', color: '#4ade80' }}>{player.donations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
