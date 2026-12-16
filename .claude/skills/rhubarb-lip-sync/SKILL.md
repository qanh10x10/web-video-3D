---
name: rhubarb-lip-sync
description: Offline phoneme-to-viseme lip-sync CLI using Rhubarb Lip Sync v1.14.0 (`rhubarb.exe`) to generate 9 Preston Blair mouth shapes (A-H, X) in JSON for Blender Shape Keys, Three.js Morph Targets, or 2D SVG/Canvas mouths.
---

# Rhubarb Lip Sync (`v1.14.0`)

Binary installed at:
`C:\Users\PC\.gemini\config\tools\rhubarb-lip-sync\rhubarb.exe`

## Generate Viseme Cues (JSON)
```powershell
& "C:\Users\PC\.gemini\config\tools\rhubarb-lip-sync\rhubarb.exe" -f json -o cues.json input.wav
```
Optional dialog text improves phoneme accuracy:
```powershell
& "C:\Users\PC\.gemini\config\tools\rhubarb-lip-sync\rhubarb.exe" -f json -d script.txt -o cues.json input.wav
```

## Preston Blair Mouth Shapes (`A-H`, `X`)
- `X`: Idle / rest closed mouth
- `A`: Closed mouth for `P`, `B`, `M`
- `B`: Slightly open / clenched teeth (`K`, `S`, `T`, `EE`)
- `C`: Open medium (`EH`, `AE`)
- `D`: Wide open (`AA` / `AH`)
- `E`: Slightly rounded (`AO`, `ER`)
- `F`: Puckered lips (`UW`, `OW`, `W`)
- `G`: Upper teeth on lower lip (`F`, `V`)
- `H`: Tongue raised behind teeth (`L`)

Map `cues.json` (`mouthCues`: `{ start, end, value }`) directly to Blender Shape Keys, Three.js `mesh.morphTargetInfluences`, or 2D mouth sprite/SVG state machines with smooth 40-60ms crossfades.
