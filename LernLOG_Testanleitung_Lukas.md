# Testanleitung für Lukas: LernLOG an der Heimbürge (Testfassung v1)

Hallo Lukas,

danke, dass du dir Zeit für einen intensiven Testdurchlauf von **LernLOG** nimmst!
LernLOG soll an der Heimbürge das **selbstorganisierte Lernen** strukturieren: Lehrkräfte stellen digitale Lernstrecken aus frei kombinierbaren Bausteinen zusammen, Schüler:innen arbeiten selbstständig (im Stationsarbeiten- oder Lerntheke-Modus), und Lehrkräfte behalten Lernstände, Wahlentscheidungen, adaptive Lernpfade sowie Abgaben sauber im Blick.

---

## 1. Zugang & Testmodus

- **Live-App (Vercel):** `https://lernlog.vercel.app`
  *(Hinweis: Falls beim Öffnen eine Vercel-Anmeldung erscheint, gibt Tim dir entweder die Freigabe in den Vercel-Einstellungen oder einen Direkt-Bypass-Link.)*
- **GitHub-Repository:** `https://github.com/schlayer1/lernlog`
- **Wie speichert diese Testfassung?**
  Ohne Cloud-Anbindung läuft LernLOG automatisch im **lokalen Testmodus** (Speicherung im eigenen Browser über LocalStorage + IndexedDB für echte Datei-Uploads). Du kannst also **gefahrlos alles ausprobieren, löschen, hochladen und verändern**.
- **Demo-Daten zurücksetzen:** Oben rechts in der Leiste findest du jederzeit den Button **`Demo-Reset`**, falls du wieder in den Ausgangszustand zurückmöchtest.
- **Rollenwechsel mit 1 Klick:** Über die Schnellwechsel-Leiste oben kannst du direkt zwischen **`Lehrkraft`** und vier vorbereiteten Schüler:innen (**`Anna M. (7a)`**, **`Ben K. (7a)`**, **`Lea S. (7b)`**, **`Tom W. (7b)`**) wechseln.
  *(Falls du das manuelle Login-Fenster testen willst: Das Lehrkraft-Testpasswort lautet `HBS2026`; Schüler:innen melden sich mit Klasse + 4-stelligem Kürzel wie `AMUE` oder per Name → automatische Kürzelgenerierung an.)*

---

## 2. Test-Durchlauf (ca. 15–20 Minuten)

### Szenario A: Schüler-Perspektive testen (ca. 6 Min.)
1. **Als `Anna M. (7a · AMUE)` starten** (oben in der Schnellwechsel-Leiste anklicken).
2. Öffne die Lernstrecke **„Brüche verstehen“** (*Stationsarbeiten*).
   - Prüfe links den **Lernpfad**: `B1` ist erledigt, die **adaptive Verzweigung** hat automatisch `B2a · Vertiefung` (weil Annas Schwierigkeitsindex `< 3,5` war) geöffnet, während `B2b` ausgeblendet/nicht erforderlich ist.
   - Klicke auf **`B2a · Vertiefung`** und hake die zweite Teilaufgabe ab → der Fortschritt springt auf **100 %**, und erst jetzt öffnet sich der **Wahlbaustein `B3`** („Wähle eine Option“).
   - Wähle z. B. **`Aufgabe XY · Pizzabäckerei`**, teste dort:
     - **„Alles erledigt (100 %)“**
     - **„Persönliche Notizen“** (nur für Schüler:in sichtbar)
     - **„Lernziel-Check“** (`Kann ich` / `Teilweise` / `Noch nicht`)
     - Eine beliebige Datei (Bild/PDF/Text) unter **„Meine Lösung hochladen“** hochladen und wieder ansehen.
   - Prüfe unten links die Box **„Mein Lern-Log & Ziel“** (Ziel-Datum, Vorhaben, Coaching-Hinweis der Lehrkraft).
3. **Wechsle kurz zu `Lea S. (7b · LSCH)`**:
   - Lea hat `B1` als schwieriger bewertet (Index `4,3 ≥ 3,5`) → prüfe, dass sich für sie statt `B2a` der Pfad **`B2b · Angeleitete Übung`** geöffnet hat!
4. **Wechsle kurz zu `Ben K. (7a · BKOE)`** oder bleibe bei Anna bis Baustein **`B4 · Gemeinsamer Lerncheck`**:
   - Probiere bei einer gesperrten Musterlösung oder bei `B4` (Gegenprüfung durch Lehrkraft) den Button **„Freigabe anfragen“** / **„Prüfung / Bestätigung anfragen“** aus.
5. Teste zusätzlich die zweite Lernstrecke **„Mittelalter – Leben auf der Burg“** im Modus **Lerntheke** (alle Bausteine direkt offen).

---

### Szenario B: Lehrkraft – Begleiten & Rückmelden (`3 · Begleiten`) (ca. 6 Min.)
1. Wechsle oben wieder auf **`Lehrkraft`** und klicke auf den Tab **`3 · Begleiten & Klassenübersicht`**.
2. **Offene Anfragen (gelbe Box oben):**
   - In Klasse `7a` liegt eine offene Freigabe-Anfrage von Ben K. vor; wechsle auch auf Klasse **`7b`**, dort wartet **Tom W.** auf die Gegenprüfung seines Bausteins `B4`.
   - Teste den **1-Klick-Button** (`Lösung freigeben` / `Bestätigen`).
3. **Strikte Klassentrennung prüfen:**
   - Vergleiche in derselben Lernstrecke „Brüche verstehen“ die Ansicht für **Klasse `7a`** und **Klasse `7b`** – Stände, Abgaben und Durchschnitts-Schwierigkeitsindizes bleiben sauber getrennt.
4. **Abgaben, Schnell-Feedback & interne Notiz prüfen:**
   - Öffne bei einem Schüler die Abgaben (Button **`1 neu`** / **`Abgaben`**):
     - Sieh dir die eingereichte Datei an, nutze einen der **Feedback-Schnellbausteine** (oder lege mit `+ Baustein` einen eigenen an) und speichere eine Rückmeldung.
     - Teste das Feld **„Coaching-Hinweis“** und das Feld **„Vertrauliche Lehrkraft-Notiz (Nur Lehrkräfte)“**.
   - Wechsle kurz in die Schüleransicht dieses Schülers und prüfe, ob die Rückmeldung + „Gesehen“-Badge dort ankommen (und ob die vertrauliche Lehrkraft-Notiz dort zuverlässig unsichtbar bleibt!).
5. **Druckbaren Lernbericht testen:**
   - Klicke in der Übersicht rechts in einer Schülerzeile auf **`Bericht`** → prüfe die Druckvorschau (**Bericht drucken / als PDF speichern**).
6. **Klassenweite Lösungsfreigabe testen:**
   - Klicke oben auf **`Musterlösungen freigeben`** und teste die Freigabe für eine ganze Klasse oder einzelne Schüler:innen.

---

### Szenario C: Lehrkraft – Eigene Lernstrecke erstellen (`1 · Erstellen`) (ca. 5 Min.)
1. Wechsle in den Tab **`1 · Erstellen & Lernstrecken`** und klicke auf **`+ Neue Lernstrecke`**.
2. Lege eine kurze Test-Lernstrecke für dein eigenes Fach an:
   - Weise sie einer oder mehreren Klassen/Jahrgängen zu.
   - Baue mindestens einen **Standard-Baustein** (mit gemischten Materialien, Niveaustufe, Teilaufgaben, Tipp und Musterlösung mit einer der 4 Sichtbarkeitsregeln) sowie optional eine **Wahlbaustein-Gruppe** oder **Adaptive Verzweigung** ein.
   - Veröffentliche die Lernstrecke.
3. Teste **`Teilen & QR-Code`** (QR-Icon auf der Karte) sowie **`Kopieren (ohne Schülerstände)`** und **`Als Vorlage sichern`**.

---

### Szenario D: Geräte-Check (kurz)
- Falls ein **iPad** oder **Smartphone** griffbereit liegt: Öffne den Link dort und prüfe Lesbarkeit, Touch-Bedienung (Buttons, Checklisten, Modals) und Seitenaufteilung.

---

## 3. Rückmeldebogen für Lukas (gerne kurz ausfüllen & zurücksenden)

1. **Verständlichkeit & Einstieg:**
   - Hast du dich sowohl in der Schüler- als auch in der Lehrkraftansicht sofort zurechtgefunden? Wo hat eine Beschriftung oder ein Hinweis gefehlt?
   - *Deine Rückmeldung:* …

2. **Didaktischer Ablauf (Erstellen → Lernen → Begleiten):**
   - Fühlen sich **Stationsarbeiten**, **Lerntheke**, **Wahlbausteine** und **Adaptive Verzweigungen** im Schulalltag praktikabel an?
   - Was war besonders hilfreich (z. B. Schwierigkeitsindex, Freigabe-Anfragen, Gegenprüfung, Lernbericht, Schnell-Feedback)?
   - *Deine Rückmeldung:* …

3. **Was fehlt oder stört im Unterrichtsalltag noch?**
   - Gibt es Klickwege, die zu umständlich sind (z. B. beim Erstellen von Bausteinen oder beim Korrigieren von Abgaben)?
   - *Deine Rückmeldung:* …

4. **Fehler / Bugs / Darstellungsprobleme:**
   - Auf welchem Gerät / Browser getestet? Gab es Fehler, abgeschnittene Elemente oder unerwartetes Verhalten?
   - *Deine Rückmeldung:* …

5. **Einordnung für den nächsten Schritt (Appportal):**
   - Würdest du LernLOG später lieber **direkt als integriertes Tool im HBS-Appportal** sehen (so wie Tafel/Menti/Kahoot) oder als **eigenständige App mit eigener Kachel** im Appportal? Warum?
   - *Deine Einschätzung:* …

Vielen Dank fürs Testen!
