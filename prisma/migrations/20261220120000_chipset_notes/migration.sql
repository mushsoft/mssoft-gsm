-- One-time content load (no schema change): technician notes on phone chipsets,
-- repair and flashing focused, published as Software Tips. Legitimate methods
-- only (no activation or auth bypass). Fixed ids + ON CONFLICT DO NOTHING so
-- they are added once and admin edits are never overwritten.

INSERT INTO "RepairGuide" ("id", "category", "title", "brand", "modelName", "videoUrl", "thumbnail", "content", "toolsUsed", "createdAt") VALUES
('software-tip-identify-chipset', 'SOFTWARE', 'How to Identify a Phone''s Chipset Before You Flash', 'All brands', '', NULL, '',
$tip$Knowing the exact chipset decides which flashing method and box tool you use. Guessing wastes time and risks a dead boot.

1. Check the model first. Find the exact model number (Settings, About, or the box label) and look up its specifications. The listing names the chipset, for example Snapdragon, Helio, Dimensity, Exynos, Unisoc or Kirin.
2. On a phone that still boots, a CPU info app (for example CPU-Z) reads the chipset, cores and model.
3. Match the maker to the method:
- Qualcomm Snapdragon: EDL 9008 mode, QFIL or a box tool.
- MediaTek (Helio, Dimensity): BROM or Preloader, SP Flash Tool.
- Unisoc / Spreadtrum: Research Download or SPD Upgrade.
- Samsung Exynos: Download mode and Odin.
- Apple A series: DFU or Recovery and a restore.
- Kirin (Huawei): service or testpoint flashing.
4. Confirm the exact firmware version and region before flashing. A wrong build can brick the phone or lose network.

Write the model and chipset on the job card so the right firmware is downloaded once.$tip$,
ARRAY['CPU-Z', 'Box tool'], now() - interval '1 minutes'),

('software-tip-qualcomm-edl-flashing', 'SOFTWARE', 'Qualcomm Snapdragon: EDL 9008 Flashing Basics', 'Qualcomm', '', NULL, '',
$tip$Qualcomm phones flash in EDL (Emergency Download, the port shows as 9008). Use it to restore firmware on a dead or software-faulty phone you own or are servicing.

1. Prepare the correct firmware for the exact model: the firehose programmer (prog_firehose or an MBN), plus the rawprogram and patch XML files.
2. Install the Qualcomm USB driver (QDLoader 9008).
3. Enter EDL: on many models hold Volume Up and Volume Down while plugging in, or use an EDL cable, or the authorised box tool's command. A hardware testpoint is a last resort for a dead board.
4. Flash with QFIL (Flat Build or raw program) or a supported box tool. Load the programmer, browse the rawprogram and patch files, then Download.
5. Newer Qualcomm devices need signed firmware and authorised access. Use genuine firmware and an authorised tool, not forced methods.

Never flash a phone you cannot verify belongs to the person in front of you. For a lost or stolen device, stop and advise the legitimate owner route.$tip$,
ARRAY['QFIL', 'QDLoader 9008 driver', 'EDL cable'], now() - interval '2 minutes'),

('software-tip-mtk-brom-flashing', 'SOFTWARE', 'MediaTek (MTK): BROM and Preloader Flashing', 'MediaTek', '', NULL, '',
$tip$MediaTek phones flash with SP Flash Tool using a scatter file. BROM is the deepest mode and works even on many dead boots.

1. Download the exact firmware for the model. It contains a scatter file that lists every partition and its address.
2. Install the MTK VCOM and preloader USB drivers.
3. Open SP Flash Tool, load the scatter, and pick Download Only (not Format All unless you know the layout).
4. Power off the phone. Hold the correct key (often Volume Down) and connect USB to enter Preloader or BROM, or use a testpoint on a dead board.
5. Modern MediaTek chips require authentication (DAA and SLA). Load the matching Download Agent and the authentication file, or use an authorised box tool that provides it legitimately. Do not use auth bypass on devices you cannot verify you own.

Read back and keep a backup of the working firmware before you write, so you can return the phone to its original state.$tip$,
ARRAY['SP Flash Tool', 'MTK VCOM driver', 'Scatter firmware'], now() - interval '3 minutes'),

('software-tip-unisoc-spd-flashing', 'SOFTWARE', 'Unisoc / Spreadtrum (SPD): Flashing with Research Download', 'Unisoc', '', NULL, '',
$tip$Unisoc (formerly Spreadtrum) phones, common in budget itel, Tecno and Infinix models, flash with the Research Download or SPD Upgrade tool using a PAC firmware file.

1. Get the exact PAC firmware for the model.
2. Install the SPD / Unisoc USB drivers.
3. Open Research Download (or SPD Upgrade), load the PAC, then press Start.
4. Power off the phone. Hold Volume Down (or Volume Up on some models) and connect USB so it enters download mode. On a dead board, briefly short the boot testpoint while connecting.
5. The tool writes FDL1 and FDL2, then the partitions. Do not disconnect until it reports pass.

For a phone that only needs a network or software fix, flash the same build it shipped with to avoid losing IMEI or signal. Back up the NV and IMEI partitions first where the tool allows it.$tip$,
ARRAY['Research Download', 'SPD driver', 'PAC firmware'], now() - interval '4 minutes'),

('software-tip-samsung-exynos-odin', 'SOFTWARE', 'Samsung Exynos: Download Mode and Odin', 'Samsung', '', NULL, '',
$tip$Samsung phones on Exynos (and Snapdragon Samsungs too) flash official firmware with Odin in Download mode.

1. Download the exact firmware for the model and region. A four file set is AP, BL, CP and CSC.
2. Install the Samsung USB drivers.
3. Enter Download mode: on modern Galaxy models hold Volume Up and Volume Down while plugging into the PC, then confirm.
4. Open Odin and load BL, AP, CP and CSC in their slots. Use HOME_CSC to keep data, or CSC for a clean wipe.
5. Leave Re-Partition off unless you are using a matching PIT on purpose. Press Start and wait for PASS.

For a phone stuck on the logo or in a bootloop, a clean CSC flash of the same or a newer build usually fixes it. Reactivation needs the owner's Google and Samsung account, which is the legitimate route after a factory reset.$tip$,
ARRAY['Odin', 'Samsung USB driver', 'Stock firmware'], now() - interval '5 minutes'),

('software-tip-apple-dfu-restore', 'SOFTWARE', 'Apple A-series: DFU, Recovery and Restore', 'Apple', '', NULL, '',
$tip$iPhones do not flash like Android. You restore iOS through Recovery or DFU using Finder, iTunes or a tool such as 3uTools.

1. For a software fault or bootloop, try Recovery mode first: it reinstalls iOS and, with Update, can keep data.
2. For a deeper fault, use DFU mode (the screen stays black) and Restore. Restore erases the phone.
3. Use the matching IPSW for the exact model. A wrong IPSW will not install.
4. Errors such as 4013 or 9 often point to a hardware fault (battery, NAND, charging or a loose shield), not just software.

Activation Lock stays after a restore. It can only be cleared by the owner signing in with their Apple ID, or by Apple with proof of ownership. Never offer to remove it any other way.$tip$,
ARRAY['Finder / iTunes', '3uTools', 'Matching IPSW'], now() - interval '6 minutes'),

('software-tip-kirin-service-flashing', 'SOFTWARE', 'Kirin (Huawei / HiSilicon): Service and Testpoint Flashing', 'HiSilicon', '', NULL, '',
$tip$Huawei phones on Kirin chipsets are the hardest to service because the bootloader is locked and official firmware is tightly controlled.

1. For a phone that boots, use the eRecovery or HiSuite route to repair the system with the owner signed in.
2. For a dead boot or bootloop, board software is written over a testpoint or test mode with an authorised tool (for example DC-Phoenix) and genuine firmware for the exact build.
3. Match the firmware to the exact model, region and current version. Kirin devices are very sensitive to a mismatched build.
4. Expect limits: bootloader unlocking is closed, so many Android style flashes do not apply.

On HarmonyOS models, treat it the same way: authorised service firmware only. For account or activation issues, use the owner's Huawei ID and the legitimate recovery route.$tip$,
ARRAY['DC-Phoenix', 'Testpoint cable', 'Genuine firmware'], now() - interval '7 minutes'),

('software-tip-chipset-box-tools', 'SOFTWARE', 'Choosing the Right Box Tool for Each Chipset', 'All brands', '', NULL, '',
$tip$The chipset decides which tool earns its money. A short guide for the bench:

1. Qualcomm: QFIL is free for firehose flashing. Box tools (for example UMT, Unlock Tool, Octoplus) add drivers, repair and authorised functions.
2. MediaTek: SP Flash Tool is free. Authorised box tools handle DAA and SLA authentication legitimately and speed up repeat jobs.
3. Unisoc: Research Download or SPD Upgrade, plus box tools that add model support.
4. Samsung: Odin for firmware, and box tools for deeper service work.
5. Apple: Finder, iTunes or 3uTools for restore, and hardware programmers for NAND and storage work.

Buy from trusted sellers, keep your tool's licence and credits current, and only run functions on devices you can verify belong to the customer. Our shop stocks genuine DC-Unlocker, Octoplus and related tools, with setup help.$tip$,
ARRAY['DC-Unlocker', 'Octoplus', 'SP Flash Tool', 'QFIL'], now() - interval '8 minutes')
ON CONFLICT ("id") DO NOTHING;
