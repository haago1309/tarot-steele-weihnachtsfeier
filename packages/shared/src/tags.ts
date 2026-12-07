/**
 * Themen für die Legung. Es gibt bewusst KEINE freie Texteingabe: Gäste tippen nur auf
 * ein Thema (oder keins). So gelangen keine Namen, keine Fragen zu Kolleg:innen und keine
 * Anweisungen an die KI – und die Steele braucht keine Bildschirmtastatur.
 * Klassiker (Beruf, Geld, Liebe) gibt es auf Olivers Wunsch, aber positiv gerahmt: Freude, Fülle, Herz.
 * Konkretes bleibt tabu (Gehalt, Kündigung, Beförderung, Trennung, Gesundheit; Test: guard.test.ts).
 * `featured` = auf dem ersten Themen-Screen, alle übrigen hinter „Mehr“.
 */
export interface ThemeTag {
  id: string;
  label: string;
  question: string;
  /** Warmer Schlusssatz der klassischen Deutung für dieses Thema */
  closing: string;
  featured?: boolean;
}

const t = (id: string, label: string, question: string, closing: string, featured = false): ThemeTag => ({ id, label, question, closing, featured });

export const SINGLE_TAGS: ThemeTag[] = [
  t("beruf", "Beruf & Berufung", "Was bringt mir im Beruf Freude und Energie?", "Dort, wo die Energie ist, liegt die Freude.", true),
  t("geld", "Geld & Fülle", "Wie lade ich mehr Fülle in mein Leben ein?", "Fülle beginnt mit dem, was schon da ist. Von dort wächst sie weiter.", true),
  t("liebe", "Liebe & Herz", "Was braucht mein Herz gerade?", "Dein Herz weiß, was ihm guttut. Hör diesen Winter öfter hin.", true),
  t("familie", "Familie & Freunde", "Was stärkt meine Verbindungen?", "Die Menschen, die du liebst, sind dein schönstes Licht. Die Feiertage sind Zeit für sie.", true),
  t("neujahr", "Mein 2027", "Was darf ich 2027 erwarten?", "Geh neugierig hinein. Die Karten geben dir ein Licht mit.", true),
  t("kraft", "Neue Kraft", "Wo finde ich neue Kraft?", "Deine Kraft ist näher als gedacht. Oft reicht ein ruhiger Abend."),
  t("neuanfang", "Ein Neuanfang", "Wofür ist jetzt die richtige Zeit?", "Die Zeit zwischen den Jahren ist gut für einen kleinen ersten Schritt."),
  t("wachsen", "Was in mir wächst", "Was will in mir wachsen?", "Was in dir wächst, hat Zeit. Wie ein Samen im Winter sammelt es Kraft."),
  t("leicht", "Mehr Leichtigkeit", "Wo darf ich lockerer werden?", "Leichtigkeit beginnt oft mit einem Lachen. Heute Abend gibt es viele Gelegenheiten."),
  t("freude", "Kleine Freuden", "Was schenkt mir im Winter Freude?", "Achte auf die kleinen Lichter. Diesen Winter sind sie überall."),
  t("mut", "Mut", "Wofür darf ich mutiger sein?", "Mut ist oft nur ein kleiner Schritt. Die Karten stehen hinter dir."),
  t("gelassen", "Gelassenheit", "Wie werde ich gelassener?", "Gelassenheit ist wie Schnee. Sie macht die Welt leise und ruhig."),
  t("kreativ", "Kreativität", "Was will ich erschaffen?", "Eine Idee wartet darauf, ausprobiert zu werden. Schenk ihr einen Winterabend."),
  t("abenteuer", "Abenteuer & Reisen", "Welches Abenteuer ruft mich?", "Das nächste Abenteuer muss nicht weit weg sein. Vielleicht wartet es um die Ecke."),
  t("freundschaft", "Freundschaft", "Was stärkt meine Freundschaften?", "Freundschaft wächst durch kleine Gesten. Eine Nachricht oder ein Anruf reicht schon."),
  t("zuhause", "Zuhause & Geborgenheit", "Wo fühle ich mich geborgen?", "Geborgenheit ist ein Ort und ein Gefühl. Gönn dir diesen Winter beides."),
  t("wunsch", "Ein Herzenswunsch", "Was wünsche ich mir von Herzen?", "Ein Wunsch, den man ausspricht, kommt näher. Die Kerzen haben zugehört."),
  t("loslassen", "Loslassen", "Was darf ich im alten Jahr lassen?", "Was du loslässt, macht Platz. Das alte Jahr nimmt es gern mit."),
  t("neugier", "Neugier & Lernen", "Was möchte ich Neues entdecken?", "Neugier ist eine gute Begleiterin. Lass dich 2027 von ihr führen."),
  t("kompass", "Mein innerer Kompass", "Was zeigt mir die Richtung?", "Dein innerer Kompass zeigt schon in die richtige Richtung. Vertrau ihm."),
  t("zeit", "Zeit für mich", "Wie schenke ich mir mehr Zeit?", "Zeit für dich ist wichtig. Trag sie dir fest in den Kalender ein."),
  t("entscheidung", "Eine Entscheidung", "Was hilft mir, mich zu entscheiden?", "Oft kennt das Bauchgefühl die Antwort schon. Hör beim nächsten Spaziergang hin."),
  t("staerken", "Meine Stärken", "Welche Stärke darf ich mehr zeigen?", "Du hast mehr Stärken, als du zeigst. Lass eine davon öfter leuchten."),
  t("inspiration", "Inspiration", "Was inspiriert mich gerade?", "Ideen findest du dort, wo du staunst. Der Winter ist voll davon."),
];

export const GROUP_TAGS: ThemeTag[] = [
  t("zusammenarbeit", "Zusammenarbeit", "Was hilft uns, gut zusammenzuarbeiten?", "Gute Zusammenarbeit lebt von Momenten wie diesem: zusammen lachen, zusammen staunen.", true),
  t("projekte", "Neue Projekte", "Worauf dürfen wir uns bei Neuem freuen?", "Neues gelingt am besten mit Neugier und Rückenwind. Davon habt ihr viel.", true),
  t("erfolg", "Gemeinsamer Erfolg", "Was lässt uns gemeinsam erfolgreich sein?", "Euer Erfolg liegt in der Mischung. Jede Karte steht für etwas, das jemand mitbringt.", true),
  t("verbindet", "Was uns verbindet", "Was verbindet uns als Runde?", "Was euch verbindet, sieht man hier: Ihr steht zusammen vor denselben Karten.", true),
  t("unser2027", "Unser 2027", "Was erwartet uns 2027?", "Gemeinsam ist jeder Anfang leichter.", true),
  t("staerke", "Was uns stärkt", "Was macht uns gemeinsam stark?", "Eure Stärke liegt in der Mischung. Jede Person bringt etwas Eigenes mit."),
  t("leicht", "Mehr Leichtigkeit", "Wo dürfen wir lockerer werden?", "Lockerheit steckt an. Heute Abend ist der beste Moment, damit anzufangen."),
  t("wuensche", "Wünsche für den Winter", "Was wünschen wir uns für die dunkle Zeit?", "Die dunkle Zeit ist die Zeit der Wünsche. Sagt einen davon laut, die Kerzen hören zu."),
  t("abenteuer", "Neue Abenteuer", "Welches Abenteuer wartet auf uns?", "Das nächste Abenteuer beginnt vielleicht mit dem nächsten Glühwein und einer guten Idee."),
  t("feiern", "Gemeinsam feiern", "Was gibt es bei uns zu feiern?", "Es gibt mehr zu feiern, als man denkt. Heute Abend ist ein guter Anfang."),
  t("superkraft", "Unsere Superkraft", "Was ist unsere geheime Superkraft?", "Jede Runde hat eine Superkraft. Eure liegt offen auf dem Tisch."),
  t("mitnehmen", "Was wir mitnehmen", "Was nehmen wir aus diesem Jahr mit?", "Packt das Schöne aus diesem Jahr gut ein. Es wärmt auch im nächsten."),
  t("loslassen", "Was wir loslassen", "Was dürfen wir im alten Jahr lassen?", "Was ihr loslasst, nimmt das alte Jahr gern mit. Mit leichtem Gepäck reist es sich besser."),
  t("ideen", "Gute Ideen", "Welche Idee will zu uns?", "Gute Ideen kommen gern, wenn man zusammen lacht. Ihr seid auf dem richtigen Weg."),
  t("mut", "Mut für Neues", "Wofür dürfen wir mutiger sein?", "Gemeinsam ist Mut leichter. Eine Person fängt an, die anderen machen mit."),
  t("zusammenhalt", "Zusammenhalt", "Was hält uns zusammen?", "Zusammenhalt zeigt sich in kleinen Momenten wie diesem. Passt gut darauf auf."),
  t("freude", "Freude teilen", "Wie teilen wir mehr Freude?", "Geteilte Freude ist doppelte Freude."),
  t("traum", "Ein gemeinsamer Traum", "Wovon träumen wir gemeinsam?", "Ein gemeinsamer Traum ist wie ein Stern. Zusammen sieht man ihn besser."),
  t("gelassen", "Gelassenheit", "Wie bleiben wir gelassen?", "Gelassenheit steckt an. Atmet einmal gemeinsam tief durch."),
  t("kompass", "Unser Kompass", "Was zeigt uns die Richtung?", "Euer gemeinsamer Kompass funktioniert. Die Karten zwinkern zustimmend."),
  t("ueberraschung", "Überraschungen", "Welche Überraschung hält 2027 bereit?", "Überraschungen machen das Jahr bunt. Lasst ein paar schöne zu."),
  t("kreativ", "Kreativität", "Was können wir gemeinsam erschaffen?", "Wenn ihr eure Ideen zusammenwerft, entsteht etwas, das niemand allein schafft."),
  t("dankbar", "Dankbarkeit", "Wofür sind wir dankbar?", "Dankbarkeit macht den Winter heller. Vielleicht sagt ihr heute einmal Danke zueinander."),
];

/** Wie das Thema im Schlusssatz heißt („Für deinen Beruf heißt das: …“). Fehlt ein Eintrag: „dein Thema „Label““. */
const TOPIC: Record<string, string> = {
  beruf: "deinen Beruf",
  geld: "deine Fülle",
  liebe: "dein Herz",
  familie: "deine Familie und Freunde",
  neujahr: "dein 2027",
  zusammenarbeit: "eure Zusammenarbeit",
  projekte: "eure neuen Projekte",
  erfolg: "euren gemeinsamen Erfolg",
  verbindet: "eure Runde",
  unser2027: "euer 2027",
};

/** Weitere Schlusssätze für die Themen auf dem ersten Screen, damit es nicht immer gleich klingt. */
const MORE_CLOSINGS: Record<string, string[]> = {
  beruf: ["Gute Arbeit fühlt sich manchmal an wie Spielen. Such diese Momente.", "Das, was dir leicht fällt, ist oft dein größtes Talent."],
  geld: ["Reich ist, wer sich über kleine Dinge freuen kann.", "Teilen macht die Fülle größer, nicht kleiner."],
  liebe: ["Ein warmes Wort zur richtigen Zeit kann Wunder wirken.", "Liebe wächst dort, wo man sich Zeit füreinander nimmt."],
  familie: ["Ein Anruf, ein Lachen, ein gemeinsames Essen: So einfach geht Nähe.", "Gute Menschen um sich zu haben, ist ein echtes Geschenk."],
  neujahr: ["2027 darf ein Jahr voller kleiner Lichter werden.", "Das neue Jahr ist wie ein leeres Buch. Die erste Seite schreibst du."],
  zusammenarbeit: ["Gemeinsam lachen ist der beste Kitt für jedes Team.", "Jede Person bringt etwas mit, das die anderen stärker macht."],
  projekte: ["Am Anfang steht oft nur eine Idee und eine Runde, die mitmacht.", "Neues braucht Mut, und zusammen ist Mut leichter."],
  erfolg: ["Erfolg schmeckt am besten, wenn man ihn zusammen feiert.", "Kleine Siege zählen auch. Feiert sie ruhig öfter."],
  verbindet: ["Momente wie dieser verbinden mehr als jedes Meeting.", "Ihr steht zusammen vor denselben Karten. Das sagt schon viel."],
  unser2027: ["2027 darf ein Jahr voller gemeinsamer Lichtblicke werden.", "Das neue Jahr wird gut, wenn ihr es zusammen angeht."],
};

/** Thema zur Frage (die Session kennt nur die Frage): Anrede-Wort und mögliche Schlusssätze. */
export function themeFor(question: string | null): { topic: string; closings: string[] } | null {
  if (!question) return null;
  const single = SINGLE_TAGS.find((x) => x.question === question);
  const tag = single ?? GROUP_TAGS.find((x) => x.question === question);
  if (!tag) return null;
  const topic = TOPIC[tag.id] && (single ? !["zusammenarbeit", "projekte", "erfolg", "verbindet", "unser2027"].includes(tag.id) : true)
    ? TOPIC[tag.id]!
    : `${single ? "dein" : "euer"} Thema „${tag.label}“`;
  return { topic, closings: [tag.closing, ...(MORE_CLOSINGS[tag.id] && tag.featured ? MORE_CLOSINGS[tag.id]! : [])] };
}

/** Schlusssatz zur Frage eines Tags (die Session kennt nur die Frage) */
export function closingFor(question: string | null): string | null {
  if (!question) return null;
  return [...SINGLE_TAGS, ...GROUP_TAGS].find((x) => x.question === question)?.closing ?? null;
}

export function findTag(id: string | null | undefined, group: boolean): ThemeTag | null {
  if (!id) return null;
  return (group ? GROUP_TAGS : SINGLE_TAGS).find((x) => x.id === id) ?? null;
}
