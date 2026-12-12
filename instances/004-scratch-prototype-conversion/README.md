# 004: Block-prototype lock-in and conversion to native code

## Problem

Scratch is a fast, visual prototyping surface, but a proven prototype
normally exits only through manual rewrite into a native runtime or game
engine, discarding the tested structure.

## Root cause

The lock-in is structural. A .sb3 file is a zip containing project.json, a
complete machine-readable description of targets, blocks, variables,
broadcasts, costumes, and sounds. The missing piece is a compiler from
that description to production targets.

## Corrective implementation

scratch-prototype-converter: one parser, two emitters. C++17 with raylib
(sprites as entities, scripts as coroutines, broadcasts as events, clones
as entity copies) and Unity C# MonoBehaviour templates (one component per
sprite, scripts as coroutines, broadcasts on a static event bus). Rapid
prototyping in Scratch, then converting the proven prototype into
production templates, with Unity as the named target.

## Verification

Sample project converted with zero unsupported opcodes, compiled clean,
and run headlessly at fixed timestep for 300 frames with state-log proof.
Unity templates compile-checked against an API stub (0 warnings, 0
errors; stub is not Unity, editor import remains the final check).
Seventeen tests including a corrupted-project negative control. Proof
video in the repository and release.

Location: https://github.com/Frozen-In-Flames/scratch-prototype-converter
Demo: https://frozen-in-flames.github.io/scratch-prototype-converter/
