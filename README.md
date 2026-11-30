# LernLOG an der Heimbürge

Digitales Lernmodul für selbstorganisiertes Lernen an der Staatlichen Regelschule Heimbürgeschule Kahla.

## Schnellstart (Testmodus)

```bash
npm install
npm run dev
```

Ohne `.env.local` startet LernLOG automatisch im **lokalen Testmodus** (LocalStorage + IndexedDB für echte Datei-Uploads) mit den vorbefüllten Demo-Lernstrecken **„Brüche verstehen“** und **„Mittelalter – Leben auf der Burg“** sowie 4 Demo-Schüler:innen in den Klassen `7a` und `7b`.

- **Lehrkraft-Passwort im Standalone-Login:** `HBS2026` (anpassbar über `VITE_LERNLOG_TEACHER_PASSCODE`)
- **Schnellwechsel-Leiste:** Oben in der Leiste mit 1 Klick zwischen `Lehrkraft` und `Anna M.`, `Ben K.`, `Lea S.`, `Tom W.` wechseln.

## Cloud-Anbindung (Dediziertes Firebase-Projekt + Cloudflare R2)

Um das Free-Tier-Kontingent des zentralen Schulprojekts (`terminkalender-7f269`) nicht zu belasten, nutzt LernLOG eine **eigene, benannte Firebase-App-Instanz (`hbs-lernlog`)** mit eigener Firestore-Datenbank:

1. In der Firebase Console ein neues Projekt anlegen (z. B. `hbs-lernlog`, Spark Free Tier: 50.000 Reads/Tag, 20.000 Writes/Tag, 1 GiB Speicher).
2. Firestore aktivieren und die Regeln aus `firestore.rules` übernehmen.
3. `.env.example` nach `.env.local` kopieren und die `VITE_LERNLOG_FIREBASE_*`-Werte sowie die `R2_*`-Variablen (bestehender Bucket `hbs-schulmaterialien`, Dateien landen sauber getrennt unter dem Prefix `lernlog/`) eintragen.

## Tests & Build

```bash
npm test       # Vitest Unit-Tests der Lernweg-, Status- & Sichtbarkeits-Engine
npm run build  # TypeScript-Prüfung & Vite Production Build
```

## Spätere Integration ins HBS Appportal

Das gesamte Fachmodul liegt gekapselt unter `src/modules/lernlog/`:
- **Option A (Direkt als Tool im Appportal):** Ordner `src/modules/lernlog/` ins Appportal kopieren und `<LernLogModule embeddedInPortal initialUser={...} />` einbinden (siehe `src/modules/lernlog/adapters/portalAdapterSkeleton.ts`).
- **Option B (Eigenständige App im Appportal):** Dieses Projekt direkt auf Vercel deployen und als App-Kachel im Portal verlinken.
