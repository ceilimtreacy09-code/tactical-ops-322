# IRON CORPS — Product Requirements Document

## Tagline
"Discipline Before Motivation."

## Vision
A discipline operating system for high-performance individuals, themed as a military tactical command center. Tracks discipline, compliance, consistency, and identity — not just effort.

## Tech Stack
- **Frontend**: Expo React Native + Expo Router (SDK 54), React Native Reanimated, react-native-svg
- **Backend**: FastAPI + MongoDB (motor)
- **AI**: Claude Sonnet 4.5 via `emergentintegrations` (EMERGENT_LLM_KEY)
- **Auth**: Emergent-managed Google OAuth

## Implemented Features (MVP)

### Onboarding (4 steps)
1. **Enlistment** — codename, age, height, weight, fitness baseline (RECRUIT/SOLDIER/ELITE), operational focus (7 goals)
2. **Training Doctrine** — choose RECON / TITAN / GHOST / WARLORD (each colors UI accents)
3. **AI Commander** — choose IRON GENERAL / STRATEGIST / VETERAN / TITAN / SHADOW personality
4. **Security Protocol** — set 6-digit Operator PIN + optional biometric (Face ID / fingerprint)

### Security Stack
- **6-digit PIN** (SHA-256 hashed, stored in `expo-secure-store`/keychain)
- **Biometric unlock** (`expo-local-authentication`) — auto-prompts on lock screen
- **Auto-lock after 5 min idle** (foreground timer + AppState background→foreground check)
- **Manual "LOCK NOW"** action in Settings
- **5-strike lockout** on PIN entry → forced extraction (logout)
- **Forgot PIN → Force Extraction** flow on lock screen
- **Session expiry warning** — `/api/auth/session-info` exposes `days_remaining` and `expiring_soon`; Settings shows red alert card when < 1 day

### Settings (`/settings`)
- Operator file display (codename, rank, doctrine, email)
- Change PIN flow (verify current → new → confirm)
- Toggle biometric (re-prompts authentication before enabling)
- Lock Now
- Session info with expiry warning
- Logout with `"CONFIRM EXTRACTION?"` confirmation dialog (clears server session + local security state)

### COMMAND Dashboard (`/tabs/command`)
- Operator codename + rank + doctrine
- Animated radar sweep showing Combat Readiness
- Discipline / streak / weekly ops stats
- Rank XP progression ring with promotion-eligible badge
- Today's Orders: Primary / Secondary / Bonus mission slots with one-tap complete + failure consequence
- 7-day combat readiness graph
- Daily tactical quote
- Logout

### TRAINING (`/tabs/training`)
- 4 workout templates: Recruit Foundations / Infantry / Special Forces / Black Ops
- Each shows duration, XP reward, calorie estimate, exercise drills
- "EXECUTE MISSION" awards XP, advances rank, updates streak/readiness

### FUEL — Nutrition (`/tabs/fuel`)
- Manual meal logging (calories + protein/carbs/fats)
- Daily ration cards with macro breakdown
- Combat Fuel Efficiency meter (protein vs target)
- Hydration tracker with +250/500/750ml quick logs
- Targets auto-calculated from operator weight

### DISCIPLINE (`/tabs/discipline`)
- 8 non-negotiables (wake-up 0500, cold shower, no social, reading, meditation, deep work, hydration, lights out)
- Compliance ring with color-coded thresholds + red alerts when behind
- 7-day discipline chain
- Each completion awards bonus XP

### COMMS — AI Tactical Commander (`/tabs/comms`)
- Real-time chat with chosen commander persona (Claude Sonnet 4.5)
- Persona-specific system prompts (5 personalities)
- Context-aware (rank, doctrine, streak, today's compliance) injected per message
- Persistent history in Mongo

## API Surface (all under `/api`)
- `POST /auth/google/session`, `GET /auth/me`, `POST /auth/logout`
- `POST /operator/onboard`
- `GET /workouts/catalog`, `POST /workouts/log`, `GET /workouts/logs`
- `POST /nutrition/meal`, `GET /nutrition/today`, `POST /nutrition/hydration`
- `GET /discipline/today`, `POST /discipline/check`, `GET /discipline/week`
- `GET /missions/today`, `POST /missions/complete/{slot}`
- `POST /commander/chat`, `GET /commander/history`
- `GET /analytics/summary`, `GET /quote/today`

## Design System
- Matte black (#0A0A0A) base, military green (#4B5320), tactical olive (#3B422B)
- Red alerts (#FF3B30), amber warnings (#FF9F0A)
- Doctrine accents: RECON teal, TITAN amber, GHOST white, WARLORD red
- Sharp angular `TacticalCard` with corner notches
- Animated `RadarSweep` (reanimated rotation)
- `ProgressRing` SVG components
- Bold uppercase typography, mono HUD values

## Smart Business Enhancement
**Elite Subscription tier** (future): unlocks Black Ops workouts, custom commander voices, advanced analytics (War Room), squad battles, hardcore "Spartan Protocol" mode.

## Roadmap (not in MVP)
- Squad/clan system, leaderboards
- Smartwatch / wearable integration
- AR workout guidance
- Barcode scanner + AI meal photo logging
- App blocker / dopamine detox enforcement
- Notification push system
- Custom theme unlocks (Night Ops, Desert Storm, Arctic Recon, etc.)
