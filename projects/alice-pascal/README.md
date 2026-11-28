# ALICE Pascal on FreeDOS

ALICE: The Personal Pascal is Brad Templeton’s structure-aware Pascal IDE.
The small DOS build uses FreeDOS to locate its syntax templates, overlays
and help through the DOS program path.

In Brickwright, open **Machines → 80386 → ALICE Pascal**. Select the
[FreeDOS 1.4 Floppy Edition ZIP](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
or its `120m/x86BOOT.img` and choose **Run**. Brickwright verifies the
selected media, fetches the published ALICE files and boots a session copy
of the floppy. ALICE appears in Controller with the guest keyboard and
full-screen control. Saves go to the session copy. Use **Save image** in
Controller after saving your work to download the current floppy. Open
the downloaded image under **Machines → 80386 → FreeDOS VGA** to resume.

ALICE opens the original `DEMO.AP` workspace, converted from Pascal text
by the guest’s `APIN` utility on the first boot. Press **F1** to run it and see
`42`. Press **Space** to return to the editor.

For mounting the ALICE files yourself, run `./fetch.sh` in an empty
directory. Put the downloaded files together on a FreeDOS volume and
run `ALICE`. The same package includes `APIN` for converting Pascal text
to ALICE’s editable program format.

[Upstream source and the author’s Artistic-1.0 grant](https://github.com/DosWorld/alicepascal/tree/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5)
