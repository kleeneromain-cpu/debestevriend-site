export const metadata = {
  title: 'DeBesteVriend - Live Clan Tracker',
  description: 'Live rankings en TH19 stats voor DeBesteVriend clans',
};

export default function RootLayout({ children }) {
  return (
    <html lang="nl">
      <body style={{ margin: 0, backgroundColor: '#0f172a', color: '#f8fafc', fontFamily: 'system-ui, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
