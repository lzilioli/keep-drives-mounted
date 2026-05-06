// ***********************************************
// Keep Drives Mounted
// ***********************************************
// Originally by Michael Scaramozzino - DreamLight.com
// http://dreamlight.com/how-to-keep-a-network-drive-mounted-on-mac-os-x/
//
// Adapted to support multiple volumes and an external JSON config so the
// same compiled applet works for anyone without recompiling.
//
// The original notice from Michael:
//   Michael Scaramozzino and DreamLight Incorporated make no warranties
//   whatsoever regarding this script. For educational purposes only.
//   USE AT YOUR OWN RISK!
// ***********************************************
//
// Build (creates Keep Drives Mounted.app in the repo root):
//   osacompile -l JavaScript -o "Keep Drives Mounted.app" source.js
//
// Or open this file in Script Editor (set Language: JavaScript), then
// File > Export... with format "Application" and "Stay open after run
// handler" checked. Disable code signing when exporting.
//
// First run requires granting the resulting app access to System Events
// in System Settings > Privacy & Security > Automation.
//
// Config is read from ~/.config/keep-drives-mounted/config.json.
// See config.example.json in the repo for the schema.
// ***********************************************

ObjC.import('stdlib');

var app = Application.currentApplication();
app.includeStandardAdditions = true;
var system = Application('System Events');

var HOME = $.getenv('HOME');
var CONFIG_PATH = HOME + '/.config/keep-drives-mounted/config.json';

var config = loadConfig();
var tIdleSeconds = config.idleSeconds || 30;
var volumes = config.volumes || [];

function loadConfig() {
	try {
		var raw = app.read(Path(CONFIG_PATH));
		return JSON.parse(raw);
	} catch (e) {
		app.displayNotification(
			'Keep Drives Mounted: missing or invalid config at ' + CONFIG_PATH,
			{ withTitle: 'Keep Drives Mounted' }
		);
		return { volumes: [] };
	}
}

function getDisabledPath(vol) {
	return HOME + '/Desktop/DISABLED-' + vol.name + '-AUTOMOUNT';
}

// Called at designated idle intervals by the stay-open applet.
function idle() {
	for (let vol of volumes) {
		if (!checkServer(vol)) continue;
		if (checkIsDisabled(vol)) continue;
		checkVolumes(vol);
	}
	return tIdleSeconds;
}

// Run once at startup so the first check happens immediately rather
// than waiting tIdleSeconds.
idle();

function checkIsDisabled(vol) {
	try {
		readFile(getDisabledPath(vol));
		return true;
	} catch (e) {
		return false;
	}
}

function checkServer(vol) {
	try {
		var result = app.doShellScript('dscacheutil -q host -a name ' + vol.serverName + '.local');
		return !!(result && result.trim());
	} catch (e) {
		return false;
	}
}

function checkVolumes(vol) {
	var volMounted = false;
	var volList = system.disks();
	for (var i = 0; i < volList.length; i++) {
		if (volList[i].name() == vol.name) {
			volMounted = true;
			break;
		}
	}

	if (!volMounted) {
		try {
			app.mountVolume(vol.name, { onServer: vol.serverName });
		} catch (err) {
			app.displayNotification(
				'Mount of ' + vol.name + ' on ' + vol.serverName + ' failed: ' + err +
				'. Disabling until you re-enable it manually.',
				{ withTitle: 'Keep Drives Mounted' }
			);
			writeTextToFile('true', getDisabledPath(vol));
		}
	}
}

function readFile(file) {
	return app.read(Path(file.toString()));
}

function writeTextToFile(text, file, overwriteExistingContent) {
	try {
		var openedFile = app.openForAccess(Path(file.toString()), { writePermission: true });
		if (overwriteExistingContent) app.setEof(openedFile, { to: 0 });
		app.write(text, { to: openedFile, startingAt: app.getEof(openedFile) });
		app.closeAccess(openedFile);
		return true;
	} catch (error) {
		try { app.closeAccess(file); } catch (e) {}
		return false;
	}
}
