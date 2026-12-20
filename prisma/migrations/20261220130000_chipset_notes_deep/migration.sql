-- Deepen the eight chipset Software Tips (found in / trigger / flash / gotchas)
-- and add three more: Google Tensor, a testpoint-entry explainer, and
-- restoring IMEI the legitimate way. Legitimate methods only (no activation or
-- auth bypass, and only a device's own original IMEI). The UPDATEs target the
-- fixed ids from 20261220120000_chipset_notes; the INSERTs are guarded.

UPDATE "RepairGuide" SET "content" = $tip$Knowing the exact chipset decides the flash protocol, the tool, the firmware format, and how you force a dead phone into a flashable state. Guessing wastes downloads and risks a brick.

Four ways to identify it:
1. Model lookup. Find the exact model number (Settings, About, or the label under the battery or on the box) and read its specifications. The chipset is named there: Snapdragon, Helio, Dimensity, Unisoc, Exynos, Tensor or Kirin.
2. CPU info app. On a phone that boots, CPU-Z or Device Info HW reads the chipset, cores and model.
3. Box tool read. Most box tools report the CPU when they connect, even in download mode.
4. The chip marking. Under a microscope the main SoC is marked with the maker and part number (for example MSM or SM for Qualcomm, MT67 for MediaTek, Exynos, SC for Unisoc).

Then match maker to method:
- Qualcomm Snapdragon: EDL 9008, QFIL or box tool.
- MediaTek (Helio, Dimensity): BROM or Preloader, SP Flash Tool.
- Unisoc / Spreadtrum: download mode, Research Download, PAC file.
- Samsung Exynos: Download mode and Odin.
- Google Tensor: fastboot and the Android Flash Tool.
- Apple A series: DFU or Recovery and a signed IPSW.
- Kirin (Huawei): service or testpoint flashing.

Confirm the exact firmware version and region before you write. Note the model and chipset on the job card so the right firmware is downloaded once.$tip$, "toolsUsed" = ARRAY['CPU-Z', 'Device Info HW', 'Box tool'] WHERE "id" = 'software-tip-identify-chipset';

UPDATE "RepairGuide" SET "content" = $tip$Qualcomm phones flash in EDL (Emergency Download, the port shows as Qualcomm HS-USB QDLoader 9008). It is the low level service mode used to restore firmware on a dead or software-faulty phone you own or service.

Found in: most Xiaomi, Redmi and POCO; OnePlus; many Oppo, Realme and Vivo upper models; some region Samsung flagships; older Pixel; Nokia and Motorola.

How to trigger EDL:
1. Key combo: power off, then hold Volume Up and Volume Down together while inserting USB to the PC. Screen stays black, Device Manager shows QDLoader 9008.
2. Command: adb reboot edl, or fastboot oem edl, where the vendor left it open.
3. EDL (deep flash) cable: a cable wired to force 9008 without opening the phone.
4. Testpoint: on a dead board, short the labelled EDL point to ground while connecting. Use your testpoint diagram for the exact model.

How to flash:
1. Get the exact firmware: the firehose programmer (prog_firehose_ddr.elf or an .mbn), rawprogram0.xml, patch0.xml and the images.
2. Install the Qualcomm QDLoader 9008 driver.
3. In QFIL select the programmer, browse the rawprogram and patch XMLs, then Download. Or use an authorised box tool (UMT, Unlock Tool, Octoplus).

Gotchas: modern Snapdragons need a signed, authenticated firehose; authorised box tools supply it legitimately. A wrong region or build can kill the modem (no signal) or hard brick. Never flash a device you cannot verify the customer owns.$tip$, "toolsUsed" = ARRAY['QFIL', 'QDLoader 9008 driver', 'EDL cable', 'Box tool'] WHERE "id" = 'software-tip-qualcomm-edl-flashing';

UPDATE "RepairGuide" SET "content" = $tip$MediaTek phones flash with SP Flash Tool using a scatter file. Preloader is the first mode; BROM (Boot ROM) is the deepest and lives in mask ROM, so it answers even on many dead boots. That is why MTK is the easiest family to revive.

Found in: a huge share of Tecno, Infinix and itel (very common here), plus budget Xiaomi and Redmi, Realme and Oppo budget, Vivo budget and Nokia, and Dimensity in some flagships.

How to trigger:
1. Preloader: power off, hold Volume Down (sometimes Volume Up) and connect USB. The PC shows MediaTek Preloader USB VCOM for only a second or two, so the flash must already be waiting to catch it.
2. BROM: hold both volume keys, or start the download first and then plug in a powered-off phone, or use a testpoint (short the boot / KCOL0 point to ground while connecting) on a dead board.

How to flash:
1. Download the exact firmware; it contains the scatter file (MT67xx_Android_scatter.txt) mapping every partition and address.
2. Install MTK VCOM and preloader drivers.
3. In SP Flash Tool load the scatter, choose Download Only (not Format All unless you know the layout), press Download, then connect to trigger.

Gotchas: modern MediaTek needs DAA and SLA authentication; load the matching Download Agent and auth file, or use an authorised tool that provides them legitimately. Do not use auth bypass on devices you cannot verify you own. Always read back and save the working firmware first so you can restore the original state.$tip$, "toolsUsed" = ARRAY['SP Flash Tool', 'MTK VCOM driver', 'Scatter firmware'] WHERE "id" = 'software-tip-mtk-brom-flashing';

UPDATE "RepairGuide" SET "content" = $tip$Unisoc (formerly Spreadtrum) is the deep-budget chipset. It flashes in download mode with the Research Download or SPD Upgrade tool using a single PAC firmware file.

Found in: budget itel, Tecno Spark and POP, Infinix Smart, many sub entry Androids and 4G feature phones sold across East Africa.

How to trigger:
1. Key combo: power off, hold Volume Down (or Volume Up on some) and connect USB to enter download mode.
2. Boot pin / testpoint: on a dead board, briefly short the boot pin to ground while connecting so the chip exposes the download port.

How to flash:
1. Get the exact PAC firmware for the model.
2. Install the SPD / Unisoc drivers.
3. In Research Download (or SPD Upgrade) load the PAC and press Start, then connect the phone. It writes FDL1, then FDL2, then the partitions. Do not disconnect until it reports Passed.

Gotchas: it is easy to lose IMEI and NV on these. Back up the NV and IMEI partitions first where the tool allows, and for a network or software fix reflash the same build the phone shipped with. If IMEI is lost, restore only the phone's own original number from its label (see the IMEI note).$tip$, "toolsUsed" = ARRAY['Research Download', 'SPD driver', 'PAC firmware'] WHERE "id" = 'software-tip-unisoc-spd-flashing';

UPDATE "RepairGuide" SET "content" = $tip$Samsung phones (Exynos or Snapdragon) flash official firmware through Download mode with Odin on the PC.

Found in: Samsung Galaxy. Exynos in many regions, Snapdragon in others; the stock flash workflow is the same.

How to trigger Download mode:
1. Modern Galaxy (USB-C, no Home button): power off, hold Volume Up and Volume Down together, connect USB while holding, then press Volume Up to accept the warning.
2. Older models: Home, Volume Down and Power together, then Volume Up to confirm.

How to flash:
1. Download the exact firmware for the model and region. A four file set is AP, BL, CP and CSC. AP is the system, BL the bootloader, CP the modem, CSC the region and carrier config.
2. Install the Samsung USB drivers.
3. In Odin load BL, AP, CP and CSC into their slots. Use HOME_CSC to keep user data, or CSC for a clean wipe. Leave Re-Partition off unless you are using a matching PIT on purpose. Press Start and wait for PASS.

Gotchas: downgrades are usually blocked by a bootloader fuse (an older build will fail). After a wipe the phone's own Google and Samsung accounts must be entered by the owner; that is the only legitimate reactivation.$tip$, "toolsUsed" = ARRAY['Odin', 'Samsung USB driver', 'Stock firmware (AP/BL/CP/CSC)'] WHERE "id" = 'software-tip-samsung-exynos-odin';

UPDATE "RepairGuide" SET "content" = $tip$iPhones do not flash partitions like Android. You restore a signed iOS image (IPSW) through Recovery or DFU using Finder, iTunes or a tool such as 3uTools.

Found in: all iPhones and cellular iPads.

How to trigger:
1. Recovery mode: connect to the PC, then quick-press Volume Up, quick-press Volume Down, then hold the Side button until the recovery (cable) screen appears.
2. DFU mode (deeper, screen stays black): the same start, but release Side at the right moment while holding Volume Down. Done right the screen is completely black yet the PC detects the device.

How to restore:
1. Use the matching IPSW for the exact model. It must still be signed by Apple; an old or wrong IPSW will not install.
2. Update tries to keep data; Restore erases the phone.
3. In Finder or iTunes, hold the restore option and browse the IPSW, or let 3uTools pick it.

Gotchas: restore errors such as 4013, 9 or 14 usually point to hardware (battery, NAND, charging IC, a loose shield), not just software. Activation Lock survives any restore and clears only when the owner signs in with their Apple ID, or Apple clears it with proof of ownership. Never offer to remove it any other way.$tip$, "toolsUsed" = ARRAY['Finder / iTunes', '3uTools', 'Matching signed IPSW'] WHERE "id" = 'software-tip-apple-dfu-restore';

UPDATE "RepairGuide" SET "content" = $tip$Huawei phones on Kirin chipsets are the hardest to service: the bootloader is locked tight and official firmware is tightly controlled.

Found in: Huawei P and Mate series, and older Honor before the brand split. Newer Huawei run HarmonyOS with the same service realities.

How to repair or flash:
1. If it boots: use eRecovery (connect to Wi-Fi, download and recover, with the owner signed in) or HiSuite system repair on the PC.
2. If it is dead or bootlooping: board software is written over a testpoint or test mode with an authorised tool (for example DC-Phoenix) and genuine firmware for the exact build.
3. Match the firmware to the exact model, region and current version. Kirin is very unforgiving of a mismatched build.

Gotchas: bootloader unlocking is closed, so most Android style flashes (fastboot, scatter) do not apply. Expect to need authorised service firmware and tools. For account or activation problems, use the owner's Huawei ID and the legitimate recovery route only.$tip$, "toolsUsed" = ARRAY['DC-Phoenix', 'HiSuite', 'Testpoint cable', 'Genuine firmware'] WHERE "id" = 'software-tip-kirin-service-flashing';

UPDATE "RepairGuide" SET "content" = $tip$The chipset decides which tool earns its money. A short guide for the bench:

1. Qualcomm: QFIL is free for firehose flashing. Box tools (UMT, Unlock Tool, Octoplus) add drivers, repair functions and authorised access.
2. MediaTek: SP Flash Tool is free. Authorised box tools handle DAA and SLA authentication legitimately and speed up repeat jobs.
3. Unisoc: Research Download or SPD Upgrade, plus box tools that add model support.
4. Samsung: Odin for firmware, and box tools for deeper service work.
5. Google Tensor: the Android Flash Tool or fastboot, no box tool needed for stock.
6. Apple: Finder, iTunes or 3uTools for restore, and hardware programmers for NAND and storage work.
7. Kirin: authorised service tools only (for example DC-Phoenix).

Buy from trusted sellers, keep your tool's licence and credits current, keep genuine drivers installed, and only run functions on devices you can verify belong to the customer. Our shop stocks genuine DC-Unlocker, Octoplus and related tools, with setup help.$tip$, "toolsUsed" = ARRAY['DC-Unlocker', 'Octoplus', 'SP Flash Tool', 'QFIL'] WHERE "id" = 'software-tip-chipset-box-tools';

INSERT INTO "RepairGuide" ("id", "category", "title", "brand", "modelName", "videoUrl", "thumbnail", "content", "toolsUsed", "createdAt") VALUES
('software-tip-google-tensor-fastboot', 'SOFTWARE', 'Google Tensor (Pixel): Fastboot and the Android Flash Tool', 'Google', '', NULL, '',
$tip$Google Tensor powers the Pixel 6 and later. It is built on a Samsung foundation but flashed the Google way, not with Odin. (Older Pixels were Qualcomm, so use EDL for those.)

Found in: Pixel 6, 7, 8 and 9 series and their a and Pro variants.

How to trigger:
1. Bootloader / fastboot: power off, hold Volume Down and Power, or run adb reboot bootloader.
2. Fastbootd (userspace fastboot, for dynamic partitions): from the bootloader choose Recovery, or adb reboot fastboot.

How to flash:
1. Easiest: the Android Flash Tool at flash.android.com in Chrome. It reads the exact model and installs Google's official build over USB.
2. Manual: download the factory image for the exact model and run the included flash-all script with platform-tools (fastboot).
3. Non-destructive repair: sideload the full OTA image in recovery to fix the system without wiping.

Gotchas: flashing a factory image or unlocking the bootloader normally wipes the phone. Many functions need OEM unlocking enabled in Developer options first. Use only the image that matches the exact Pixel model.$tip$,
ARRAY['Android Flash Tool', 'platform-tools (fastboot)', 'Factory / OTA image'], now() - interval '9 minutes'),

('software-tip-testpoint-entry', 'SOFTWARE', 'Using Testpoints to Enter Flash Mode on a Dead Board', 'All brands', '', NULL, '',
$tip$When a board is so dead that no key combo brings up a download mode, a testpoint forces the chip into its low level loader. It is a last resort and needs the correct point for the exact model.

What a testpoint is: a tiny labelled pad on the board that, shorted to ground at power-on, makes the SoC boot into its emergency loader instead of normal boot.

How to do it safely:
1. Find the exact point from a reliable diagram for that model (this is what the testpoint diagram library is for). The point differs per model, even within a brand.
2. Open the phone and expose the point. Some models need the battery disconnected.
3. With fine tweezers or a jumper, hold the point to a ground pad (any shield frame) while you connect the USB cable to the PC.
4. Hold until the port enumerates: Qualcomm shows 9008, MediaTek shows Preloader or BROM, Unisoc shows the diag port.
5. Release, then start the flash.

Per family: Qualcomm uses the EDL point; MediaTek the boot or KCOL0 point; Unisoc the boot pin.

Gotchas: shorting the wrong pad can damage the board, so confirm the point first. Keep the short brief, only long enough to enumerate. If it does not appear, recheck the point, the cable and the drivers before trying again.$tip$,
ARRAY['Testpoint diagram', 'Fine tweezers / jumper', 'Microscope'], now() - interval '10 minutes'),

('software-tip-restore-imei-legitimately', 'SOFTWARE', 'No Signal After Flashing: Restoring IMEI the Right Way', 'All brands', '', NULL, '',
$tip$A phone that loses signal (no IMEI, no network, no baseband) after a flash almost always had its modem or NV data overwritten by a wrong firmware or a careless Format All. Fix it the correct way, using only the device's own original number.

Why it happens:
1. Flashing a different region or build overwrote the modem / NV partition.
2. Format All on MediaTek or a bad Unisoc write wiped the IMEI / NV area.
3. A hardware fault on the modem or antenna (rule this out too).

The right fixes, in order:
1. Reflash the full correct firmware for the exact model and region, including the modem and NV, not just the system.
2. Restore from the readback or NV / IMEI backup you took before flashing. Taking that backup first is the whole reason it is painless now.
3. Use the authorised box tool's IMEI repair to write back the phone's ORIGINAL IMEI, exactly as printed on the label under the battery, on the SIM tray, or on the box. On a dual SIM phone restore both original numbers.

The rule: only ever restore a device's own original IMEI. Changing a phone's IMEI to a different number is illegal and we do not do it. If the original IMEI is unknown or the request is to change it, stop.$tip$,
ARRAY['Box tool (IMEI repair)', 'Full stock firmware', 'NV / IMEI backup'], now() - interval '11 minutes')
ON CONFLICT ("id") DO NOTHING;
