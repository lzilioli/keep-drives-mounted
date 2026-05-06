# Keep Drives Mounted

A small macOS stay-open applet that re-mounts network volumes whenever they drop. Useful if you have an always-on
NAS (or another Mac) and macOS keeps unmounting its shares after sleep, network blips, or DHCP renewals.

Originally [Michael Scaramozzino's DLI_ReMounter][dli] (DreamLight). This fork adds multi-volume support and an
external JSON config so the same compiled applet works for everyone — no recompile needed when servers or volume
names change.

[dli]: http://dreamlight.com/how-to-keep-a-network-drive-mounted-on-mac-os-x/

## How it works

Every `idleSeconds` (default 30), the applet:

1. Resolves each `serverName.local` via `dscacheutil` — skips the volume if the server isn't on the network.
2. Looks for `~/Desktop/DISABLED-<volume>-AUTOMOUNT`. If that file exists, the volume is skipped (created
   automatically after a mount failure so it stops retrying — delete the file to re-enable).
3. Asks System Events whether the volume is already mounted.
4. If not, calls `mountVolume` against the server.

## Setup (manual)

```bash
# 1. Clone
git clone https://github.com/lzilioli/keep-drives-mounted.git
cd keep-drives-mounted

# 2. Create your config
mkdir -p ~/.config/keep-drives-mounted
cp config.example.json ~/.config/keep-drives-mounted/config.json
# ...then edit ~/.config/keep-drives-mounted/config.json with your real volumes/servers

# 3. Compile to a stay-open .app
osacompile -l JavaScript -o "Keep Drives Mounted.app" source.js
# (Alternative: open source.js in Script Editor, set Language to JavaScript,
#  File > Export, format Application, check "Stay open after run handler",
#  uncheck code signing.)

# 4. Move it somewhere persistent and launch it once
mv "Keep Drives Mounted.app" /Applications/
open "/Applications/Keep Drives Mounted.app"
```

The first launch will prompt for permission to control System Events — grant it. Add the app to **System
Settings > General > Login Items** so it starts at login.

To hide it from the Dock, edit `Keep Drives Mounted.app/Contents/Info.plist` and add:

```xml
<key>LSUIElement</key>
<true/>
```

## Setup (give this to Claude)

Paste this into Claude Code on the laptop you want to set up. It will ask you for your servers/volumes and
do the rest.

```
You are setting up the Keep Drives Mounted applet on this Mac. The repo:
https://github.com/lzilioli/keep-drives-mounted

1. Clone the repo into ~/src/keep-drives-mounted (create the parent if missing). If it already exists, `git pull`.
2. Ask me, in one AskUserQuestion call with separate questions per item:
     - The hostname of my file server, without `.local` (it must resolve via Bonjour as `<name>.local`).
     - The exact names of the volumes (shares) on that server I want auto-mounted, comma-separated.
     - The poll interval in seconds (default 30 — accept that unless I say otherwise).
   Don't proceed until I answer.
3. Build the config object: `{ idleSeconds: <interval>, volumes: [{ name: "<vol>", serverName: "<host>" }, ...] }`.
   Write it to ~/.config/keep-drives-mounted/config.json (create the directory first). Pretty-print with 2-space
   indentation. Do not commit it anywhere.
4. Compile the applet:
     cd ~/src/keep-drives-mounted
     osacompile -l JavaScript -o "Keep Drives Mounted.app" source.js
   If osacompile errors out, stop and show me the error — don't try to "fix" the source.
5. Edit the resulting Keep Drives Mounted.app/Contents/Info.plist and add `<key>LSUIElement</key><true/>` so the app
   doesn't show in the Dock. Use PlistBuddy:
     /usr/libexec/PlistBuddy -c "Add :LSUIElement bool true" "Keep Drives Mounted.app/Contents/Info.plist"
   If the key already exists, set it to true instead of adding.
6. Move the .app to /Applications/ (use `mv`, not `cp`).
7. Launch it once with `open "/Applications/Keep Drives Mounted.app"` so macOS triggers the System Events
   automation prompt. Tell me to click "OK" on that prompt — do not try to click it for me.
8. Tell me to add the app to System Settings > General > Login Items so it starts at login. I will do that step
   myself; do not attempt to script it.
9. Verify by running `osascript -e 'tell application "System Events" to get name of every disk'` and confirming
   each configured volume name appears. If any are missing after ~60 seconds, check Console.app for messages from
   "Keep Drives Mounted" and report them to me.

Do not modify source.js, do not commit anything, do not write a config.json into the repo directory, and do not
add the .app to login items yourself.
```

## Disabling a volume temporarily

If a mount keeps failing the applet drops `~/Desktop/DISABLED-<volume>-AUTOMOUNT` and stops retrying that
volume. Delete that file to re-enable it.

## Credits

Original concept and most of the implementation: [Michael Scaramozzino / DreamLight][dli]. Preserved without
warranty as in the original.
