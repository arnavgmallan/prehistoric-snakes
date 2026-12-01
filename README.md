# Prehistoric Snakes 3D — Ambush Legends 🐍🌿

A realistic 3D prehistoric serpent camouflage & ambush game built with **Three.js** and **Vite**. Playable right in your browser on desktop, mobile, and **iPad** (ages 5 to 46)!

🌐 **Play Online (GitHub Pages):** [https://arnavgmallan.github.io/prehistoric-snakes/](https://arnavgmallan.github.io/prehistoric-snakes/)

---

## 🐍 All 5 Playable Prehistoric Snakes

| Snake | Scientific Name | Era & Location | Real Size | Ambush Specialty |
| :--- | :--- | :--- | :--- | :--- |
| **Titanoboa** | *Titanoboa cerrejonensis* | Paleocene (~60–58 Ma) • Cerrejón, Colombia | ~13 m | 🌊 **River Ambush Titan** — Fastest swim speed in shallow rivers & massive girth |
| **Vasuki Indicus** | *Vasuki indicus* | Middle Eocene (~47 Ma) • Kutch, Gujarat, India | ~14 m | 🏝️ **Mangrove Ambush Giant** — Longest ambush strike reach & deep mud camouflage |
| **Yurlunggur** | *Yurlunggur camfieldensis* | Miocene (~15–20 Ma) • Bullock Creek, Australia | ~6 m | 🏜️ **Billabong Stalker** — Heavy-jawed constrictor with fast lunge recovery |
| **Wonambi** | *Wonambi naracoortensis* | Pleistocene (~55,000 yrs ago) • Naracoorte, Australia | ~5.5 m | 🌈 **Rainbow Camouflage** — Fastest stealth activation & shimmering structural scales |
| **Eoconstrictor** | *Eoconstrictor fischeri* | Middle Eocene (~47 Ma) • Messel Pit, Germany | ~2.5 m | 🔥 **Infrared Heat Hunter** — Labial heat pits, iridescent green sheen & widest prey radar |

---

## ✨ Key Features

- **Realistic Procedural 3D Serpents**:
  - 512×512 procedural overlapping keeled scale albedo, bump, and roughness maps with physical iridescence (`MeshPhysicalMaterial`).
  - Smooth 44-segment articulated spine kinematics with lateral undulation, sculpted 3D heads, vertical slit-pupil eyes, hinged fang-lined jaws, flicking forked tongues, 3D constriction coils on capture, and traveling digestion boluses.
- **Adaptive Camouflage & Ambush Strike**:
  - Hold still, enter tall ferns, reeds, mossy logs, or shallow river water, or tap **HIDE (`C`)** to dynamically blend your snake's 3D scale color into the terrain beneath you.
  - Unaware prehistoric prey (*Beelzebufo* giant frog, *Anthracosuchus* croc, *Carbonemys* river turtle, *Eurohippus* dawn horse, and *Diprotodon* calf) wander close when you are hidden.
  - Once prey enters ambush range, the **⚡ STRIKE!** button and target ring pulse gold — unleash a coiled lunge or enable **Auto-Strike**!
- **Playable for Ages 5 to 46**:
  - **🌿 Explorer Mode (Ages 5–12 & Casual)**: Auto-camouflage when holding still, optional **Auto-Strike** when hidden prey approaches close, and gentle prey awareness.
  - **🔥 Apex Predator Mode (Ages 13–46+)**: Tactical stealth timing, manual strike multipliers (`2x`–`3x` Ambush Bonus), keen-eyed fast prey, and a patrolling **Megalania** rival lizard to hide from.
  - **📖 Fossil Field Guide**: Built-in encyclopedia modal with paleontological facts for all 5 extinct serpents.
- **iPad & Touch Ready**:
  - Floating left-thumb virtual analog joystick + tactile D-Pad, big right-thumb **STRIKE!**, **HIDE**, and **SNIFF** buttons, plus direct tap-on-prey striking and iOS Safari touch-unlocked Web Audio sound effects.

---

## 🎮 Controls

### iPad / Tablet / Touchscreen
- **Steer & Slither**: Touch and drag anywhere on the left side of the screen (floating analog joystick) or use the tactile bottom-left D-Pad.
- **Camouflage**: Hold still in cover or tap **🌿 HIDE**.
- **Strike**: Tap **⚡ STRIKE!** (or tap directly on a nearby prey in 3D).
- **Scent Radar**: Tap **👅 SNIFF** to flick your forked tongue.

### Desktop Keyboard & Mouse
| Input | Action |
| :--- | :--- |
| **W / A / S / D** or **Arrow Keys** | Slither & Steer |
| **Shift** | Fast Slither Surge |
| **C** | Toggle **HIDE** (Camouflage) |
| **Space** or **Click Prey** | **⚡ STRIKE!** Ambush Lunge |
| **T** | **👅 SNIFF** (Tongue Flick) |
| **V** | 🎥 Cycle Camera Angle |

---

## 🚀 Running Locally

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- `npm`

```bash
# Clone the repository
git clone https://github.com/arnavgmallan/prehistoric-snakes.git
cd prehistoric-snakes

# Install dependencies
npm install

# Start the development server (accessible on LAN for iPad testing)
npm run dev
```

Open `http://localhost:3001/` on your computer, or open the printed `Network` URL (e.g. `http://<your-ip>:3001/`) in Safari on your iPad.

### Production Build

```bash
npm run build
npm run preview
```

---

## 🛠️ Tech Stack

- **Three.js** — Real-time 3D rendering, procedural scale PBR materials, articulated spine geometry, shadows, and particle effects
- **Vite** — Fast dev server and ES module bundler
- **Web Audio API** — 100% synthesized hisses, tongue flicks, ambush heartbeat, strike impacts, and victory fanfare
- **Vanilla CSS** — Safe-area-aware responsive glassmorphic HUD for desktop and iPad

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
