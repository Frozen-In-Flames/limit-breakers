# 003. In-Browser Virtual Machine

**Domain:** operating systems; WebAssembly; sandboxed execution environments
**Status:** complete. Live demonstration at
https://frozen-in-flames.github.io/limit-breakers/instances/003-in-browser-virtual-machine/
**Implementation:** `index.html` and `assets/` in this directory; verification
tooling in `verify/`; recorded verification output in `evidence/`.

## Problem statement

A sandboxed development environment of the kind this programme documents
provides no way to run a general-purpose operating system. There is no
hypervisor, no `/dev/kvm`, no machine emulator, and no privilege to install
one. Work that requires an operating system, evaluating an OS
configuration, testing against a real kernel and shell, reproducing an
environment-dependent defect, must therefore be relocated to an external
host (the corrective measure of investigation 002) or abandoned. The
limitation is concrete: the environment can execute the author's code, but
it cannot execute an operating system for that code to run on.

## Root-cause analysis

Conventional virtualisation routes fail in the sandbox for structural
reasons, each verified by inspection of the environment: (i) hardware
virtualisation is unavailable, because the sandbox exposes no KVM device
and no nested-virtualisation CPU flags; (ii) system emulation installed
from packages is unavailable, because the sandbox's package and store
operations are themselves restricted (investigation 002 documents one such
restriction in detail); and (iii) hosted or cloud virtual machines move
the work off the author's machine and behind an account, which changes
the problem rather than solving it. The cause is therefore not a missing
package but a missing execution substrate: the sandbox offers exactly one
general-purpose, permissionless execution environment, the web browser's
JavaScript and WebAssembly runtime, and no other.

## Corrective implementation

The corrective implementation builds the missing substrate from the one
runtime the sandbox does provide. `index.html` in this directory loads
**v86**, a software x86 emulator compiled to WebAssembly, and boots a real
guest operating system from a CD image: a minimal Buildroot Linux (kernel
4.16.13, BusyBox userland) that reaches a working root shell in the page.
The visitor can type shell commands at the guest console and read the
guest's own output. Execution is entirely client-side: after the page and
its assets load, no server participates, and the guest is configured with
no network device.

A terminology correction is recorded here because the programme's rule is
that copy matches mechanism. The concept this investigation answers was
described in its source as a "Type-2 hypervisor in the browser". v86 is
not a hypervisor of any type: it does not mediate guest access to host
hardware, because there is no guest access to hardware at all. It is a
software emulator that interprets and JIT-compiles x86 instructions
inside WebAssembly. All copy in this repository describes it as such.

Before booting, the page verifies its own assets. It recomputes the
SHA-256 digest of the emulator binary, both BIOS images, and the guest
image, and compares them against a manifest published with the page
(`assets/hashes.json`). On any mismatch the page reports the failure and
does not boot. The guest image is a replaceable asset, not part of the
mechanism: any bootable x86 CD image of suitable size can be substituted,
with its digest recorded in the manifest.

### Decisions on the design questions left open by the name sheet

1. **Emulator: v86, not CheerpX.** v86 is open source under the BSD
   2-Clause licence and its prebuilt distribution (the WebAssembly binary
   and JavaScript library used here) may be self-hosted and
   redistributed, which a public GitHub Pages deployment requires.
   CheerpX is a commercial product whose public deployment is governed by
   its vendor's licensing terms. The licence-clean, self-hostable option
   was chosen; the capability difference does not affect this
   investigation, whose claim is a booted guest, not a benchmark.
2. **Guest image: the minimal Buildroot Linux distributed by the v86
   project as its demonstration guest (7.7 MB).** It boots to a shell in
   under a minute and provides the core utilities the verification
   requires. A full distribution would multiply the page weight by an
   order of magnitude and lengthen the boot, without changing the claim
   being demonstrated. The image is treated as a pinned, digest-verified
   asset (see Verification), and its provenance is recorded below.
3. **Hosting: this repository's GitHub Pages site.** The complete asset
   set is approximately 9.7 MB, well inside GitHub Pages limits, and
   serving the demo from the same repository that documents it keeps the
   evidence and the claim in one place. An empty `.nojekyll` file at the
   repository root ensures the asset files are published verbatim.

### Asset provenance and digests

All assets are in `assets/`. Digests are SHA-256, as published in
`assets/hashes.json` and reproduced by `verify/verify-hashes.js`.

| File | Source | Licence | SHA-256 |
|------|--------|---------|---------|
| `libv86.js`, `v86.wasm` | v86 project, prebuilt distribution (copy.sh/v86) | BSD 2-Clause (`assets/v86-LICENSE.txt`) | see manifest |
| `seabios.bin`, `vgabios.bin` | SeaBIOS, as distributed with v86 | LGPLv3 | see manifest |
| `guest-linux.iso` | Buildroot Linux demonstration image distributed by the v86 project | Linux kernel GPLv2; BusyBox GPLv2 | see manifest |

## Verification

Verification was performed against the exact files this directory ships,
in three parts. Recorded output is in `evidence/`.

1. **Integrity (positive).** `verify/verify-hashes.js` recomputes the
   digest of every asset and compares it with the manifest: all five
   files match (`evidence/hash-verification.txt`).
2. **Boot and interaction (positive).** `verify/verify-boot.js` loads the
   shipped assets, boots the guest headlessly under the same emulator,
   waits for the guest shell prompt, and types a command sequence at the
   guest console. The guest printed its kernel identity
   (`Linux (none) 4.16.13 ... i686 GNU/Linux` in answer to `uname -a`),
   wrote a file inside its own filesystem and read it back unchanged,
   and evaluated a shell arithmetic expression correctly
   (`evidence/boot-log.txt`, RESULT: PASS).
3. **Negative controls.** (a) A copy of the assets with a single byte of
   the guest image altered fails the integrity check with a reported
   digest mismatch and a nonzero exit
   (`evidence/negative-control-tampered-image.txt`). (b) A copy of the
   assets with the guest image zeroed never reaches a shell prompt: the
   emulator starts, and no guest boots, which demonstrates that the boot
   is the guest image's and the emulator's work and not page dressing
   (`evidence/negative-control-blank-image.txt`). (c) A copy with the
   emulator library removed cannot start at all
   (`evidence/negative-control-no-emulator.txt`).

The live page was additionally loaded over HTTPS from its published URL
after deployment, and its served assets were compared against the
manifest; see the release notes for the deployment record.

## Scope

This investigation claims one thing: a general-purpose guest operating
system can be booted and used inside a single static web page, in an
environment that offers no other way to run one. It does not claim, and
its copy does not mention as implemented, any of the further layers named
in the source concept (a named security stack, zero-trust architecture, a
sovereign mesh, exascale facilities, multiparty key fragmentation, or a
transparency ledger), nor the separate local-language-model component
named in the programme's mapping of the concept, which would require its
own investigation and its own name sheet.

## Implementation record

- Implementing commit:
  [`87af032333c69d6efd6156d8331d959d28a2c4d5`](https://github.com/Frozen-In-Flames/limit-breakers/commit/87af032333c69d6efd6156d8331d959d28a2c4d5)
  in this repository ("Investigation 003: In-Browser Virtual Machine").
- Release: [v0.3.0](https://github.com/Frozen-In-Flames/limit-breakers/releases/tag/v0.3.0),
  the first release of this repository.
- Live demonstration: served by GitHub Pages from this repository at the
  URL above. After deployment, the assets served at that URL were
  downloaded and checked against `assets/hashes.json` with
  `verify/verify-hashes.js`: all five digests match the files in this
  directory.
