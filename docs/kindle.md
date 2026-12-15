# Kindle

Shows the three tabs full screen on a jailbroken Kindle with KOReader. Tap a tab to switch (tap again for its
next page), "Refresh" to fetch, "Close" to leave. The Kindle can sleep with the dashboard open; it refreshes
when you open it, tap Refresh or wake the Kindle (about 10 s later, once Wi-Fi is back).

Tested on a Kindle Scribe (1st gen, 1860x2480). Other models work if KOReader runs on them; the battery hint
in the header reads `/sys/class/power_supply/bd71827_bat/` and stays empty where that file doesn't exist,
and `ROTATION` at the top of `main.lua` picks the landscape side.

How it works: the plugin runs `pull.sh`, which logs in to your server over SSH (KOReader ships `dbclient`),
runs `refresh.sh` there, and gets the PNGs back as a tar stream. No port is opened on the Kindle.

## Setup

1. On your computer, make a Dropbear key (macOS: `brew install dropbear`):
   ```bash
   dropbearkey -t ed25519 -f id_dropbear
   dropbearkey -y -f id_dropbear | grep ^ssh-ed25519
   ```
   Add the printed line to `~/.ssh/authorized_keys` of the server account that has the dashboard.
2. Copy to the Kindle over USB (paths are from the Kindle's root):
   - `id_dropbear` to `/mnt/us/ssh/id_dropbear`
   - `kindle/dashboard.koplugin` to `/mnt/us/koreader/plugins/dashboard.koplugin`
   - `kindle/pull.sh` to `/mnt/us/dashboard/pull.sh`
   - `kindle/config.sh.example` to `/mnt/us/dashboard/config.sh`, then fill it in
   - `kindle/Dashboard.sh` to `/mnt/us/documents/Dashboard.sh` (a library item that opens the dashboard)
3. On the server, `sh indie-dashboard/refresh.sh > /dev/null` must work for that account (it finds Node from
   PATH or nvm).
4. Open KOReader > Tools > Indie Dashboard, or tap "Dashboard" in the library.

If a refresh fails, `/mnt/us/dashboard/log.txt` has the reason and `events.log` what the plugin did.

Don't build charge limits on the Kindle's charger switch: Amazon's battery service manages it for safety.
The header only hints "Plug in" at 30% and "Unplug" at 80%.
