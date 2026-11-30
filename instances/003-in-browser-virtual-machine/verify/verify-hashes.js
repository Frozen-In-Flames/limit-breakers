"use strict";
// Integrity check for the In-Browser Virtual Machine assets.
//
// Recomputes the SHA-256 digest of every file listed in
// assets/hashes.json and compares it with the published manifest.
// Exits 0 when every digest matches, 1 on any mismatch or missing file.
//
// Usage: node verify/verify-hashes.js [asset-dir]
// The asset directory defaults to ../assets relative to this script.
// Pointing the script at a modified copy of the assets is the negative
// control: a single changed byte in any file must produce a mismatch
// and a nonzero exit.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const assetDir = process.argv[2] || path.join(__dirname, "..", "assets");
const manifestPath = path.join(assetDir, "hashes.json");

let manifest;
try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
} catch (e) {
    console.error("FAIL: cannot read manifest at " + manifestPath + ": " + e.message);
    process.exit(1);
}

let failures = 0;
for (const name of Object.keys(manifest.files)) {
    const file = path.join(assetDir, name);
    let digest;
    try {
        digest = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    } catch (e) {
        console.log("MISSING  " + name + " (" + e.message + ")");
        failures++;
        continue;
    }
    if (digest === manifest.files[name]) {
        console.log("OK       " + name + "  " + digest);
    } else {
        console.log("MISMATCH " + name);
        console.log("         manifest: " + manifest.files[name]);
        console.log("         actual:   " + digest);
        failures++;
    }
}

if (failures) {
    console.log("RESULT: FAIL (" + failures + " of " +
                Object.keys(manifest.files).length + " files)");
    process.exit(1);
}
console.log("RESULT: PASS (" + Object.keys(manifest.files).length + " files verified)");
