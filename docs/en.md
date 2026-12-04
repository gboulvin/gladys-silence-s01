# Silence S01

Monitor your Silence S01 electric scooter in Gladys Assistant.

## Installation

In Gladys, open **Integrations**, then the external integrations store, search for **Silence S01** and click **Install**.

## Configuration

Fill in the e-mail and password of your Silence app account, and the **app API key**: the public Firebase key embedded in the Silence app, published by the community project [homeassistant-silence](https://github.com/lorenzo-deluca/homeassistant-silence). Use **Test the connection**, then save. The integration is read-only: it never sends a command to the scooter, and it is not affiliated with Silence.

## Devices

One device per scooter: battery level, range, battery temperature, odometer, speed, charging, alarm and status. Go to Discovery to add it. The cloud is read every 5 minutes by default (1 minute minimum).

## Scenes and dashboards

Triggers: *Charging started*, *Charging finished*, *Alarm triggered*, *Battery low* (threshold in the settings). Action: *Refresh the scooter*, which returns battery level, range and charging. Widget: *Scooter status* (battery, range, odometer, status, alarm, last position, refresh button) for the first scooter of the account.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-silence-s01/issues).
