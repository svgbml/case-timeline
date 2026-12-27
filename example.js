'use strict';
// An invented burglary for the example button. Never put real data here: it ends up in a public repository.
// The camera runs 7:20 ahead: on its own clock the man passes after the alarm, in reality before it.
const exampleCase = (L) => JSON.stringify({ format: 'case-timeline', title: L.title,
  sources: [
    { id: 'cam', name: L.cam, type: 'camera', offset: '7:20', behind: false, margin: '0:05', note: L.camNote },
    { id: 'alarm', name: L.alarm, type: 'log', offset: '', behind: false, margin: '', note: '' },
    { id: 'phone', name: L.phone, type: 'phone', offset: '1:00:00', behind: true, margin: '', note: L.phoneNote },
    { id: 'neigh', name: L.neigh, type: 'witness', offset: '', behind: false, margin: '', note: '' },
    { id: 'susp', name: L.susp, type: 'witness', offset: '', behind: false, margin: '', note: '' },
    { id: 'lab', name: L.lab, type: 'exam', offset: '', behind: false, margin: '', note: '' },
  ],
  events: [
    [L.e1, 'at', '18:05', '', '', 'fact', L.owner, L.shop, 'alarm'],
    [L.e2, 'period', '21:45', '22:45', '10', 'stated', L.a, L.home, 'susp'],
    [L.e3, 'between', '22:00', '22:20', '', 'stated', '', L.yard, 'neigh'],
    [L.e4, 'at', '22:14:10', '', '', 'assumed', L.a, L.yard, 'cam', L.e4Note],
    [L.e5, 'at', '22:10:35', '', '', 'fact', '', L.shop, 'alarm'],
    [L.e6, 'at', '22:21:02', '', '', 'assumed', L.a, L.yard, 'cam'],
    [L.e7, 'at', '21:31:40', '', '', 'fact', L.a, '', 'phone', L.e7Note],
    [L.e8, 'until', '23:05', '', '', 'fact', '', L.shop, 'lab', L.e8Note],
  ].map(([title, when, time, time2, margin, status, who, where, source, note = '']) => ({ title, when, date: '2026-03-12', time, date2: '2026-03-12', time2, margin, status, who, where, source, note }))
    .concat([{ title: L.e9, when: 'at', date: '2026-03-16', time: '10:30', date2: '', time2: '', margin: '', status: 'fact', who: '', where: L.labPlace, source: 'lab', note: '' }]) });
globalThis.Example = {
  nl: exampleCase({ title: 'Oefenzaak: inbraak in een fietsenwinkel', cam: 'Camera achterzijde', camNote: 'Klok bij het veiligstellen vergeleken met de echte tijd.', alarm: 'Alarmsysteem', phone: 'Telefoon', phoneNote: 'Het logboek gebruikt UTC. In maart, voor de zomertijd, is dat een uur vroeger dan de Nederlandse tijd.', neigh: 'Buurvrouw', susp: 'Verklaring persoon A', lab: 'Sporenonderzoek',
    owner: 'Eigenaar', a: 'Persoon A', shop: 'Winkel', home: 'Woning persoon A', yard: 'Achterzijde winkel', labPlace: 'Laboratorium',
    e1: 'Winkel afgesloten, alarm aan', e2: 'Was thuis, volgens eigen zeggen', e3: 'Glasgerinkel gehoord', e4: 'Man loopt naar de achterdeur', e4Note: 'Dat dit persoon A is, is een aanname op basis van kleding.', e5: 'Alarm gaat af', e6: 'Man loopt weg met een fiets', e7: 'Uitgaand gesprek van 40 seconden', e7Note: 'In het logboek staat 21:31:40 UTC.', e8: 'Bloed op het raamkozijn achtergelaten', e8Note: 'Uiterlijk toen de politie het raam afschermde.', e9: 'DNA-extract gemaakt van het bloedspoor' }),
  en: exampleCase({ title: 'Practice case: burglary at a bicycle shop', cam: 'Rear camera', camNote: 'Clock compared with the real time when the footage was secured.', alarm: 'Alarm system', phone: 'Phone', phoneNote: 'The log uses UTC. In March, before summer time, that is one hour earlier than Dutch time.', neigh: 'Neighbour', susp: 'Statement by person A', lab: 'Trace examination',
    owner: 'Owner', a: 'Person A', shop: 'Shop', home: 'Home of person A', yard: 'Behind the shop', labPlace: 'Laboratory',
    e1: 'Shop locked, alarm on', e2: 'Was at home, by own account', e3: 'Breaking glass heard', e4: 'Man walks to the back door', e4Note: 'That this is person A is an assumption based on clothing.', e5: 'Alarm goes off', e6: 'Man leaves with a bicycle', e7: 'Outgoing call of 40 seconds', e7Note: 'The log says 21:31:40 UTC.', e8: 'Blood left on the window frame', e8Note: 'No later than when the police screened off the window.', e9: 'DNA extract made from the blood trace' }),
};
