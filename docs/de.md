# Silence S01

Überwache deinen Silence S01 E-Roller in Gladys Assistant.

## Installation

Öffne in Gladys **Integrationen**, dann den Store für externe Integrationen, suche **Silence S01** und klicke auf **Installieren**.

## Konfiguration

Trage E-Mail und Passwort deines Silence-App-Kontos sowie den **API-Schlüssel der App** ein: den öffentlichen Firebase-Schlüssel der Silence-App, veröffentlicht vom Community-Projekt [homeassistant-silence](https://github.com/lorenzo-deluca/homeassistant-silence). Nutze **Verbindung testen** und speichere. Die Integration ist schreibgeschützt: Sie sendet nie Befehle an den Roller und steht in keiner Verbindung zu Silence.

## Geräte

Ein Gerät pro Roller: Akkustand, Reichweite, Akkutemperatur, Kilometerstand, Geschwindigkeit, Ladevorgang, Alarm und Status. Füge es über die Erkennung hinzu. Die Cloud wird standardmäßig alle 5 Minuten gelesen (mindestens 1 Minute).

## Szenen und Dashboards

Auslöser: *Ladevorgang gestartet*, *Ladevorgang beendet*, *Alarm ausgelöst*, *Akku schwach* (Schwelle in den Einstellungen). Aktion: *Roller aktualisieren*, liefert Akkustand, Reichweite und Ladezustand. Widget: *Roller-Status* (Akku, Reichweite, Kilometerstand, Status, Alarm, letzte Position, Aktualisieren-Taste) für den ersten Roller des Kontos.

## Hilfe

Fragen oder Probleme? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-silence-s01/issues).
