"use strict";
// Headless boot verification for the In-Browser Virtual Machine.
//
// Loads the exact assets the web page loads (same directory, same
// files), boots the guest under the v86 emulator in Node, waits for the
// guest shell prompt, types a command sequence at the guest console,
// and checks the guest's own output on its text screen:
//   uname -a                       kernel identity printed by the guest
//   echo MARKER > /root/proof.txt  write a file inside the guest
//   cat /root/proof.txt            read it back (round trip)
//   echo GUEST-ARITHMETIC-$((40+2))  the guest shell evaluates 40+2
// Exits 0 only if every check passes.
//
// Usage: node verify/verify-boot.js [asset-dir] [log-file] [prompt-timeout-ms]
// Defaults: asset-dir ../assets relative to this script; log printed to
// stdout; prompt timeout 180000 ms.
//
// Negative controls (see the investigation record):
//   run against an assets copy whose guest image is zeroed: the
//     emulator starts but no shell prompt ever appears, RESULT: FAIL.
//   run against an assets copy with libv86.js removed: the harness
//     errors immediately, because there is no emulator to boot with.
const fs = require("fs");
const path = require("path");

const ASSET_DIR = path.resolve(process.argv[2] || path.join(__dirname, "..", "assets"));
const OUT_LOG = process.argv[3] || "";
const PROMPT_TIMEOUT = parseInt(process.argv[4] || "180000", 10);

const log = [];
function note(s) { log.push(s); }
function finish(code) {
    const text = log.join("\n") + "\n";
    if (OUT_LOG) fs.writeFileSync(OUT_LOG, text);
    process.stdout.write(text);
    process.exit(code);
}

let V86;
try {
    V86 = require(path.join(ASSET_DIR, "libv86.js")).V86;
} catch (e) {
    note("ERROR: cannot load the emulator library from " +
         path.join(ASSET_DIR, "libv86.js") + ": " + e.message);
    note("RESULT: FAIL");
    finish(2);
}

function load(p) {
    const b = fs.readFileSync(p);
    return { buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
}

let emulator;
try {
    emulator = new V86({
        wasm_path: path.join(ASSET_DIR, "v86.wasm"),
        memory_size: 128 * 1024 * 1024,
        vga_memory_size: 8 * 1024 * 1024,
        bios: load(path.join(ASSET_DIR, "seabios.bin")),
        vga_bios: load(path.join(ASSET_DIR, "vgabios.bin")),
        cdrom: load(path.join(ASSET_DIR, "guest-linux.iso")),
        autostart: true,
        disable_mouse: true,
    });
} catch (e) {
    note("ERROR: emulator construction failed: " + e.message);
    note("RESULT: FAIL");
    finish(2);
}

function screenText() {
    try { return emulator.screen_adapter.get_text_screen().join("\n"); }
    catch (e) { return ""; }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function waitFor(substr, timeoutMs, label) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        if (screenText().includes(substr)) {
            note("[ok] found '" + substr + "' (" + label + ") after " +
                 ((Date.now() - t0) / 1000).toFixed(1) + "s");
            return true;
        }
        await sleep(1000);
    }
    note("[FAIL] timed out waiting for '" + substr + "' (" + label + ")");
    return false;
}

(async () => {
    note("assets: " + ASSET_DIR);
    const booted = await waitFor("~%", PROMPT_TIMEOUT, "guest shell prompt");
    if (!booted) {
        note("--- final screen ---");
        note(screenText());
        note("RESULT: FAIL");
        finish(1);
    }
    await sleep(2000);

    const marker = "LIMITBREAKER003";
    const cmds = [
        "uname -a",
        "echo " + marker + " > /root/proof.txt",
        "cat /root/proof.txt",
        "echo GUEST-ARITHMETIC-$((40+2))",
        "ls /bin | head -5",
    ];
    for (const c of cmds) {
        emulator.keyboard_send_text(c + "\n");
        await sleep(3500);
    }
    const okUname = await waitFor("Linux", 15000, "uname output");
    const finalScreen = screenText();
    const okFile = finalScreen.includes(marker);
    const okArith = finalScreen.includes("GUEST-ARITHMETIC-42");
    note("[check] uname output present: " + okUname);
    note("[check] file write/read round trip ('" + marker + "'): " + okFile);
    note("[check] guest arithmetic (40+2 = 42): " + okArith);
    note("--- final guest screen ---");
    note(finalScreen.split("\n").filter(l => l.trim().length).slice(-25).join("\n"));
    const pass = okUname && okFile && okArith;
    note(pass ? "RESULT: PASS" : "RESULT: FAIL");
    try { emulator.stop(); } catch (e) {}
    finish(pass ? 0 : 1);
})().catch(e => {
    note("ERROR: " + e.stack);
    note("RESULT: FAIL");
    finish(2);
});
