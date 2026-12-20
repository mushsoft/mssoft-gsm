-- Content load (no schema change): technician notes on phone service modes and
-- how to enter them (volume combos, ADB/fastboot commands, testpoints, cables).
-- Published as Software Tips. Legitimate methods only. Fixed ids + ON CONFLICT
-- DO NOTHING so they are added once and admin edits are never overwritten.

INSERT INTO "RepairGuide" ("id", "category", "title", "brand", "modelName", "videoUrl", "thumbnail", "content", "toolsUsed", "createdAt") VALUES
('software-tip-phone-modes-map', 'SOFTWARE', 'The Full Map of Phone Service Modes and How to Enter Them', 'All brands', '', NULL, '',
$tip$A phone can boot into several modes besides normal use. Knowing which mode you need, and how to force it, is half the job. There are three ways in: button combos, a USB command, or hardware (testpoint or special cable).

The modes, and what each is for:
1. System: normal Android or iOS. Use with ADB when USB debugging is on.
2. Safe mode: Android with no third-party apps, to find a misbehaving app.
3. Recovery: wipe, factory reset, apply an update or sideload. Stock or custom (TWRP).
4. Bootloader / Fastboot: flash partitions, unlock, boot an image (Android).
5. Fastbootd: userspace fastboot for dynamic partitions (system, product).
6. Download mode (Odin): Samsung stock firmware flashing.
7. EDL 9008: Qualcomm low level emergency download.
8. Preloader / BROM: MediaTek flashing; BROM is the deepest, works on dead boots.
9. META / Factory (FTM): MediaTek engineering and hardware test modes.
10. Research Download / diag: Unisoc flashing and service port.
11. DFU / Recovery: Apple restore modes.

How to enter, in general:
- Button combos: power off, then hold a Volume key (and sometimes Power or both Volume keys) while booting or while plugging in USB. The exact combo varies by model.
- Command: with the phone on and USB debugging enabled, adb reboot recovery, adb reboot bootloader, adb reboot edl, or adb reboot fastboot.
- Hardware: an EDL or deep flash cable, or a testpoint shorted to ground at power-on for a dead board.

Always confirm the exact combo for the model first; a wrong guess just reboots normally.$tip$,
ARRAY['ADB / Fastboot', 'Testpoint diagram', 'USB cable'], now() - interval '20 seconds'),

('software-tip-mtk-meta-factory-mode', 'SOFTWARE', 'MediaTek META Mode and Factory (FTM) Mode', 'MediaTek', '', NULL, '',
$tip$MediaTek phones have two special engineering modes beyond flashing: META mode and Factory (FTM) mode. Both are legitimate service tools for a device you own or are authorised to repair.

META mode: the engineering link used to read and write the modem data, IMEI, NV and calibration. It is how you repair a lost baseband or restore a device's own original IMEI after a bad flash.
1. Use a META tool such as Maui META or SN Write, matched to the chipset.
2. Install MTK VCOM and preloader drivers.
3. In the tool choose connect, power the phone off, then plug in USB. The tool switches it into META and reads the current data.
4. Write back only the device's own original IMEI (from the label under the battery, the SIM tray or the box). Changing it to any other number is illegal.

Factory / FTM (Factory Test Mode): a built-in hardware test menu for screen, touch, sensors, camera, speaker and vibration.
1. Entered on many models by holding Volume Up while powering on, or via an engineering dialer code, or from the box tool.
2. Use it at intake and after a repair to confirm every part works.

Gotchas: META needs the matching tool and drivers; the wrong DA or version will not connect. Back up NV and IMEI before you write anything.$tip$,
ARRAY['Maui META / SN Write', 'MTK VCOM driver', 'NV / IMEI backup'], now() - interval '30 seconds'),

('software-tip-adb-fastboot-modes', 'SOFTWARE', 'ADB, Fastboot and Fastbootd: The Command Modes', 'All brands', '', NULL, '',
$tip$ADB and Fastboot are the two command line links to an Android phone from a PC. Install Google platform-tools and the phone's USB driver first.

ADB (Android Debug Bridge): works while Android is running, with USB debugging turned on (Settings, Developer options, which you unlock by tapping Build number seven times).
Useful commands:
- adb devices: confirm the phone is connected and authorised (accept the prompt on the phone).
- adb reboot recovery / bootloader / edl / fastboot: jump straight into a mode.
- adb sideload rom.zip: flash an OTA from recovery.
- adb logcat: read live logs to diagnose a crash or boot loop.
- adb pull and adb push: copy files off and onto the phone.

Fastboot (bootloader mode): a lower level, works when Android cannot boot.
- Enter with Volume Down and Power, or adb reboot bootloader.
- fastboot devices, fastboot flash <partition> <image>, fastboot reboot.
- fastboot flashing unlock (or oem unlock) unlocks the bootloader, which wipes the phone and needs OEM unlocking enabled first.

Fastbootd: a newer userspace fastboot for dynamic partitions (system, vendor, product). Enter with adb reboot fastboot, or from the bootloader menu choose Recovery then Enter fastboot.

Gotchas: if adb shows unauthorized, accept the PC's key on the phone screen. If a device is not found, the driver is usually missing.$tip$,
ARRAY['platform-tools (ADB/Fastboot)', 'USB driver', 'USB debugging'], now() - interval '40 seconds'),

('software-tip-recovery-safe-sideload-codes', 'SOFTWARE', 'Recovery, Safe Mode, Sideload and Engineering Dialer Codes', 'All brands', '', NULL, '',
$tip$Four everyday service modes and shortcuts that do not need a box tool.

Recovery mode: wipe, factory reset, or apply an update.
1. Enter with Volume Up and Power (combo varies by model), or adb reboot recovery.
2. Stock recovery can factory reset and apply an update. Custom recovery (TWRP) adds backups and manual flashing on unlocked phones.

Safe mode: boots Android with no third-party apps, to tell a software fault from an app fault.
1. On most phones, hold Power, then press and hold the Power off option until Safe mode appears, and confirm.
2. If the problem disappears in Safe mode, a downloaded app is the cause.

OTA sideload: reinstall the system without wiping, to fix a bootloop on a locked phone.
1. Boot to recovery, choose Apply update from ADB.
2. On the PC run adb sideload firmware.zip with the correct full OTA for the model.

Engineering dialer codes (type in the phone app): quick checks without opening anything.
- *#06# shows the IMEI; compare it with the label.
- *#*#4636#*#* opens a testing menu on many Androids (phone info, usage).
- *#0*# opens the hardware test menu on many Samsungs (screen, sensors, speaker).
Codes vary by brand and model, and some were removed in newer Android versions.

Gotcha: use these to diagnose before you flash. A clean sideload or a Safe mode check often saves an unnecessary firmware write.$tip$,
ARRAY['ADB sideload', 'Stock / custom recovery', 'Dialer codes'], now() - interval '50 seconds')
ON CONFLICT ("id") DO NOTHING;
