# LernLOG v2 – Testanleitung für Lukas

**Test-Link (direkt ohne Login-Schranke öffnen):**
https://lernlog.vercel.app

**Projekt:** HBS LernLOG – Adaptive Lernpfade, Förder-/Forder-Weichen & Lernbegleitung (Heimbürgeschule Kahla)  
**Testziel:** Rückmeldung zur Alltagstauglichkeit, Verständlichkeit und Bedienbarkeit von Version 2 (Schüleransicht, Autor-Baukasten + KI, Lehrkraft-Begleitung + Live-Modus)  
**Zeitaufwand:** ca. 15–20 Minuten

---

## 1. Wichtige Hinweise vorab

- **Kein Schul-Account nötig:** Oben rechts gibt es im Demo-/Testmodus die Rollen-Umschaltung (`Demo-Rolle`: **Schüler**, **Lehrkraft**, **Autor**). *(Hinweis: Im späteren produktiven Cloud-Betrieb wird diese Leiste automatisch ausgeblendet, sodass Schüler:innen nur noch ihren Kürzel-Code sehen – über `?demo=1` in der URL bleibt sie bei Bedarf erreichbar.)*
- **Lokale Testdaten:** Alle Änderungen (Häkchen, Selbstchecks, Textantworten, neue Lernpfade, Notizen) werden sicher im Browser gespeichert. Über **„Demo zurücksetzen“** oben rechts lässt sich alles jederzeit auf den Ausgangszustand zurückstellen.
- **Geschützte Schüler-Codes (`LMUE-47`):** Neue Lernenden-Kürzel erhalten automatisch eine zweistellige Prüf-Endung (z. B. `LMUE-47`), damit niemand durch Ausprobieren fremde Lernstände öffnet. Bestehende 4-stellige Demo-Kürzel wie `ANMU` funktionieren rückwärtskompatibel weiter.
- **KI-Assistent (Gemini) & eigener Key (BYOK):** Im Autor-Modus gibt es jetzt einen KI-Assistenten. Falls auf dem Server noch kein zentraler Schul-API-Key hinterlegt ist, erscheint ein Hinweis mit dem Button **„Eigenen Key (BYOK) hinterlegen“** – damit lässt sich bei Bedarf jederzeit ein eigener kostenloser Gemini-API-Key lokal im Browser nutzen.

---

## 2. Teil A: Schüler-Perspektive testen (ca. 6 Min)

1. Stelle oben rechts sicher, dass **Demo-Rolle: Schüler** aktiv ist (Demo-Profil: *Anna M.*, Kürzel `ANMU`, Klasse `7a`).
2. Prüfe die Übersicht auf dem ersten Blick:
   - Siehst du oben den **visuellen Lernpfad-Stepper** und den kompakten **„Weiter: … →“-Button**?
   - Teste auf einem schmalen Fenster/Smartphone-Format die **einklappbare Pfad-Leiste**.
3. Öffne einen Baustein und teste die neuen Lernwerkzeuge:
   - **Fokus-Timer:** Starte oben den eingebauten Timer (Standard: geschätzte Minuten bzw. 15 Min) und prüfe Pause/Reset.
   - **Formatierte Aufgaben & Merksätze:** Schau dir Überschriften, Aufzählungen und hervorgehobene `Merksatz`-Boxen an.
   - **Abgabe-Optionen:**
     - Gib eine **Direkt-Textantwort** direkt im Browser ab (ohne Dateiupload) und speichere sie.
     - Teste zusätzlich **„Datei hochladen“** bzw. auf dem Tablet/Handy **„Heft abfotografieren“**.
   - **Selbstcheck + Stilles Hilfe-Signal:**
     - Setze den Selbstcheck (*„Sicher“ / „Braucht Übung“ / „Noch offen“*).
     - Klicke auf **„Ich brauche Hilfe“** (stilles Signal ans Lehrer-Pult, ohne sich melden zu müssen) und füge optional einen kurzen Hinweis hinzu.
   - **Adaptive Verzweigung:** Öffne die **Check-Aufgabe** (`Check: Brüche im Alltag`). Wähle bewusst eine Förder- oder Forder-Option und prüfe, ob der **Basis- / Förder- / Forder-Pfad** sauber umschaltet (inkl. mehrerer Bausteine im Zweig, falls vorhanden).
4. **Kürzel-Anmeldung testen:** Klicke oben auf **„Anmelden“**, probiere den Code `LMUE-47` bzw. erstelle testweise ein neues Profil (erzeugt automatisch ein geschütztes `XXXX-NN`-Kürzel) und prüfe das Login-Erlebnis.

---

## 3. Teil B: Lehrkraft-Begleitung & Live-Modus (ca. 6 Min)

1. Wechsle oben rechts auf **Demo-Rolle: Lehrkraft** und wähle den Demo-Lernpfad für Klasse `7a`.
2. **Live-Modus & Fokus-Filter testen:**
   - Siehst du oben das **stille Hilfe-Signal** (z. B. von *Ben K.* bzw. deinen eigenen Hilfe-Klick aus Teil A)?
   - Aktiviere den Fokus-Filter **„Wer braucht mich gerade?“** – blendet die Matrix zuverlässig auf Schüler:innen mit Hilfebedarf, offenen Abgaben oder „Braucht Übung“-Bausteinen ein?
   - Schalte den **Live-Modus** (automatische Synchronisation) an/aus und teste den manuellen Refresh.
3. **Neuer Schüler-Begleit-Drawer (alles an einem Ort):**
   - Klicke in der Übersicht direkt auf einen **Schülernamen** (z. B. *Anna M.* oder *Ben K.*).
   - Teste die **4 Reiter** im seitlichen Begleit-Drawer:
     1. **Übersicht & Check:** Fortschritt, aktiver Pfad, ggf. Hilferuf direkt als **„Erledigt“** abhaken.
     2. **Abgaben & Feedback:** Sowohl **Direkt-Textantworten** als auch Datei-Abgaben sichten, als *„Gesehen“* markieren und mit einem Klick über **Schnipsel (z. B. Lob / Tipp / Bitte nochmal prüfen)** beantworten.
     3. **Lernplan & Coaching:** Verbindliches Coaching-Ziel & Termin festlegen.
     4. **Vertrauliche Notiz:** Interne Förder-/Elterngesprächs-Notiz speichern (für Schüler:innen unsichtbar).
4. **Klassenliste & Druck-/Export-Funktionen:**
   - Öffne **„Klassen & Kürzel“**: Füge probeweise 3–4 Namen per **Copy & Paste** ein (eine Zeile pro Name), lass daraus automatisch geschützte `XXXX-NN`-Codes generieren und öffne die **Druckansicht für A4-Ausschneidekärtchen**.
   - Teste in der Klassenübersicht **„CSV-Export“** (Excel-kompatibles Semikolon-Format) sowie **„Übersicht drucken“**.

---

## 4. Teil C: Autor-Baukasten, Live-Vorschau & KI-Assistent (ca. 5 Min)

1. Wechsle oben rechts auf **Demo-Rolle: Autor** und öffne den Lernpfad-Editor.
2. **Drag-and-Drop & Verzweigung:**
   - Sortiere Lernpfad-Stationen per **Drag-and-Drop** um.
   - Öffne eine Check-Verzweigung und prüfe, ob du **mehrere Bausteine hintereinander** in den Förder-/Forder-Zweig einfügen und wieder löschen kannst (`+ Baustein`).
3. **Baustein-Editor & Formatierung:**
   - Öffne einen Baustein und teste die **Formatierungs-Leiste** (`Fett`, `Kursiv`, `Liste`, `Merksatz`) zusammen mit der direkten Vorschau.
   - *(Falls KI-Key aktiv oder BYOK genutzt wird)* Teste **„Mit KI differenzieren“**, um automatisch eine Förder-/Forder-Variante vorzuschlagen.
4. **Live-Schülervorschau im Editor:**
   - Klicke direkt im Lernpfad-Editor auf **„Schüler-Vorschau“** und prüfe, ob sich dein gerade bearbeiteter Lernpfad sofort realistisch aus Schüler-Sicht durchklicken lässt, ohne die Rolle wechseln zu müssen.
5. **KI-Lernpfad-Assistent:**
   - Öffne **„Mit KI entwerfen“**, prüfe Thema/Klassenstufe/Niveaus und ob der Ablauf inkl. BYOK-Hinweis verständlich ist.

---

## 5. Kurzes Rückmelde-Protokoll (5 Fragen an dich)

Bitte antworte Tim einfach kurz per Sprachnachricht, E-Mail oder Stichpunkten zu diesen 5 Punkten:

1. **Erster Eindruck & Schülerführung:** Finden sich Schüler:innen dank Stepper, „Weiter“-Button, Fokus-Timer und Direkt-Textantwort ohne lange Erklärung zurecht?
2. **Klassenalltag & Live-Begleitung:** Hilft dir der neue Schüler-Begleit-Drawer (4 Tabs) zusammen mit dem Hilfe-Signal und dem Filter *„Wer braucht mich gerade?“* im Unterricht wirklich weiter?
3. **Kürzel & Vorbereitung:** Taugen der Copy-&-Paste-Klassenimport, die `LMUE-47`-Codes und die druckbaren A4-Kärtchen für deinen eigenen Unterrichtsstart?
4. **Baukasten & Live-Vorschau:** Fehlt beim Erstellen/Anpassen von Lernpfaden (Drag-and-Drop, Merksätze, mehrere Verzweigungs-Bausteine, KI-Hilfe) noch eine konkrete Funktion?
5. **Was hat gehakt?** Gab es einen Moment, in dem etwas unklar war, nicht gespeichert wurde oder optisch verrutscht ist?

Vielen Dank fürs Testen!
