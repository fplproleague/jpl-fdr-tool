// Browser-snippet voor /blessure-check (zie .claude/commands/blessure-check.md): leest de blessure- en
// schorsingsberichten van Siebe (@5YSiebee) in de Discord-server "JPL - Sorare - English".
//
// Claude voert dit uit met Claude in Chrome (javascript_tool), op een tabblad met een van deze kanalen:
//   #injury-updates  https://discord.com/channels/1229534375054409940/1229535711930351736
//   #suspensions     https://discord.com/channels/1229534375054409940/1297487350141685832
//   #team-news       https://discord.com/channels/1229534375054409940/1237481547880468491
//   #line-ups        https://discord.com/channels/1229534375054409940/1275021240431542333
//                    (daar enkel de lijstjes "Injured / Doubtful / Suspended" onder elke opstelling)
// Zet SINCE op ongeveer een week voor de vorige deadline. Het snippet scrolt naar boven tot SINCE, legt
// de berichten als platte tekst bovenop de pagina, en Claude leest die daarna met get_page_text
// (javascript_tool geeft maar een kort antwoord terug). Herladen van de pagina haalt de laag weer weg.
// Er wordt niets gedownload of verstuurd, en het snippet leest geen afbeeldingslinks.
(async () => {
  const SINCE = '2026-11-18T00:00:00Z';
  const LINEUPS_ONLY_LISTS = location.pathname.endsWith('/1275021240431542333');

  await new Promise(r => setTimeout(r, 1500));
  const scroller = [...document.querySelectorAll('div[class*="scroller_"]')]
    .find(d => d.querySelector('ol[data-list-id="chat-messages"]'));
  if (!scroller) return 'Geen berichtenlijst gevonden: is het kanaal al geladen? Wacht even en voer opnieuw uit.';

  const store = new Map();
  const grab = () => {
    for (const li of document.querySelectorAll('li[id^="chat-messages-"]')) {
      const id = li.id.split('-').pop();
      const content = li.querySelector('[id^="message-content-"]');
      const time = li.querySelector('time')?.getAttribute('datetime') ?? null;
      const prev = store.get(id);
      store.set(id, { id, time: time ?? prev?.time ?? null, text: content?.innerText ?? prev?.text ?? '' });
    }
  };
  const oldest = () => [...store.values()].map(m => m.time).filter(Boolean).sort()[0] ?? '9999';
  const started = Date.now();
  while (oldest() > SINCE && Date.now() - started < 45000) {
    grab();
    scroller.scrollTop = 0;
    await new Promise(r => setTimeout(r, 1500));
  }
  grab();

  const listsOnly = (text) => {
    const i = text.search(/\b(Injured|Doubtful|Suspended)\b/);
    return i < 0 ? null : text.slice(i).replace(/Check the update[\s\S]*$/, '');
  };
  const lines = [...store.values()]
    .filter(m => m.time && m.time >= SINCE)
    .sort((a, b) => a.time.localeCompare(b.time))
    .map(m => {
      const body = LINEUPS_ONLY_LISTS ? listsOnly(m.text) : m.text;
      if (!body) return null;
      const club = LINEUPS_ONLY_LISTS ? ` ${m.text.split('\n')[0].slice(0, 30)}` : '';
      return `### ${m.time.slice(0, 16)}${club}\n${body.replace(/\n{2,}/g, '\n')}`;
    })
    .filter(Boolean);

  document.getElementById('__teamnews')?.remove();
  const layer = document.createElement('article');
  layer.id = '__teamnews';
  layer.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;color:#000;overflow:auto;white-space:pre-wrap;font:12px monospace;padding:8px';
  layer.textContent = lines.join('\n');
  document.body.appendChild(layer);
  return { klaar: oldest() <= SINCE, berichten: lines.length, oudste: oldest(), volgende: 'lees nu met get_page_text' };
})();
