export interface ThemeTag {
  label: string;
  question: string;
}

export const SINGLE_TAGS: ThemeTag[] = [
  { label: "Liebe & Beziehung", question: "Was braucht meine Beziehung gerade?" },
  { label: "Beruf & Karriere", question: "Wohin entwickelt sich mein Job?" },
  { label: "Neuanfang", question: "Wofür ist jetzt die richtige Zeit?" },
  { label: "Entscheidung", question: "Was hilft mir, mich zu entscheiden?" },
  { label: "Familie & Freunde", question: "Was stärkt meine Verbindungen?" },
  { label: "Balance & Energie", question: "Wo finde ich wieder Kraft?" },
  { label: "Persönliches Wachstum", question: "Was will in mir wachsen?" },
  { label: "Das neue Jahr", question: "Was darf ich 2027 erwarten?" },
];

export const GROUP_TAGS: ThemeTag[] = [
  { label: "Zusammenarbeit", question: "Wie arbeiten wir noch besser zusammen?" },
  { label: "Unser nächstes Jahr", question: "Was erwartet uns 2027 als Team?" },
  { label: "Was uns stärkt", question: "Was macht uns als Gruppe stark?" },
  { label: "Neue Projekte", question: "Worauf sollten wir bei Neuem achten?" },
  { label: "Teamgeist", question: "Was hält uns zusammen?" },
  { label: "Herausforderungen", question: "Welche Hürde nehmen wir gemeinsam?" },
  { label: "Spaß & Leichtigkeit", question: "Wo dürfen wir lockerer werden?" },
  { label: "Wachstum", question: "Woran wachsen wir gemeinsam?" },
];
