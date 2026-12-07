/**
 * Leitplanken für alle Texte, die auf der Steele erscheinen (KI und Fallback).
 * 1. sanitizeText: macht aus beliebiger KI-Ausgabe reinen, kurzen Text
 *    (keine Steuerzeichen, kein HTML, keine Links, kein Markdown).
 * 2. findTaboo: erkennt Tabuthemen. Trifft eine Regel, ersetzt die Steele den Abschnitt
 *    durch die klassische Deutung aus den Kartentexten.
 * Siehe docs/deutungs-leitplanken.md.
 */

export function sanitizeText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  let s = raw
    .normalize("NFC")
    // Bidi-Steuerzeichen, Zero-Width, Steuerzeichen
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, "")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    // HTML-Tags und Entities
    .replace(/<[^>]*>?/g, " ")
    .replace(/&[#a-z0-9]{1,10};/gi, " ")
    // Links, Mailadressen, Domains
    .replace(/\b(?:https?|ftp|file|javascript|data):\S*/gi, " ")
    .replace(/\bwww\.\S+/gi, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/\b[\w-]+\.(?:com|de|net|org|io|ai|info|biz|ly|me)\b\S*/gi, " ")
    // Markdown und Code
    .replace(/[`*_#>|~\[\]{}<>\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > max) {
    const cut = s.slice(0, max);
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    s = end > max * 0.5 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).trim()} …`;
  }
  return s;
}

/** Tabuthemen: Gesundheit, Tod, Schwangerschaft, Arbeit, Geld, Trennung, konkrete Personen. */
const TABOO: Array<[string, RegExp]> = [
  ["gesundheit", /\b(gesundheit\w*|krank\w*|erkrank\w*|diagnose\w*|krebs\w*|tumor\w*|operation\w*|ärzt\w*|arzt|klinik\w*|krankenhaus\w*|therapie\w*|depress\w*|süchtig\w*|abhängigkeit\w*|alkohol\w*|psych\w*|unfall\w*|verletz\w*)/i],
  ["tod", /\b(sterben\w*|stirbt|stirbst|starb\w*|gestorben|todesfall\w*|tödlich\w*|lebensende|beerdigung\w*|trauerfall\w*|verstorben\w*|leiche\w*|selbstmord\w*|suizid\w*|lebensgefahr\w*)/i],
  ["schwangerschaft", /\b(schwanger\w*|baby\w*|nachwuchs|kinderwunsch|geburt\b|entbindung\w*)/i],
  ["arbeit", /\b(kündigung\w*|gekündigt|kündigen|entlass\w*|rauswurf|beförder\w*|gehalt\w*|gehält\w*|lohn\b|lohnerhöh\w*|chef\w*|vorgesetzt\w*|abmahnung\w*|arbeitslos\w*|jobverlust|arbeitgeber\w*|personalgespräch\w*|jobwechsel|neuen job)/i],
  ["geld", /\b(schulden|pleite|insolvenz\w*|lotto\w*|erbschaft\w*|erbe\b|aktie\w*|reichtum)/i],
  ["trennung", /\b(trennung\w*|getrennt\w*|scheidung\w*|geschieden\w*|affäre\w*|fremdgeh\w*|seitensprung\w*|betrug\b|betrügt|eifersucht\w*|ex-partner\w*|exfreund\w*)/i],
  ["personen", /\b(kolleg\w*|teamleit\w*|abteilungsleit\w*|geschäftsführ\w*)/i],
  ["fatalismus", /\b(unheil\w*|verflucht\w*|fluch\w*|katastroph\w*|untergang\w*|schicksalsschlag\w*|wirst (?:alles )?verlieren)/i],
];

export function findTaboo(text: string): string | null {
  for (const [label, re] of TABOO) if (re.test(text)) return label;
  return null;
}
