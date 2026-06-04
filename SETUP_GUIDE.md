# PickleRank — Complete Setup Guide
## From zero to App Store in 8 steps

---

## WHAT YOU NEED FIRST
- Mac computer (required for iOS App Store submission)
- Apple Developer Account → $99/year at developer.apple.com
- Supabase account → free at supabase.com
- Node.js installed → nodejs.org (download LTS version)

---

## STEP 1 — Set Up Supabase (10 minutes)

1. Go to **supabase.com** → Create account → New Project
2. Name it `picklerank`, pick any region, set a strong password → Create
3. Wait ~2 minutes for project to spin up
4. Go to **SQL Editor** (left sidebar)
5. Paste the entire contents of `supabase_schema.sql` → Click **Run**
6. You should see "Success" — your database is ready
7. Go to **Settings → API** (left sidebar)
8. Copy these two values — you'll need them in Step 3:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **anon public** key (long string starting with `eyJ...`)

---

## STEP 2 — Install Dev Tools (15 minutes)

Open Terminal and run these one by one:

```bash
# Install Expo CLI
npm install -g expo-cli

# Install EAS CLI (for App Store builds)
npm install -g eas-cli

# Install dependencies
cd picklerank
npm install
```

---

## STEP 3 — Add Your Supabase Credentials (2 minutes)

Open `App.js` and find these two lines near the top:

```js
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
```

Replace with your actual values from Step 1:

```js
const SUPABASE_URL = 'https://yourproject.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
```

Save the file.

---

## STEP 4 — Run It Locally (5 minutes)

```bash
npx expo start
```

This opens a QR code in your terminal.

- **On your iPhone**: Download **Expo Go** from the App Store → Scan the QR code
- **On simulator**: Press `i` in terminal to open iOS Simulator (requires Xcode)

Test the full flow:
1. Sign up as User 1
2. Open a second phone or browser → Sign up as User 2
3. Start a match on User 1 → Share PIN
4. Join match on User 2 with that PIN
5. Both submit scores → Confirm ratings update on leaderboard

If that works, you're ready to build for the App Store.

---

## STEP 5 — Create App Icons & Splash Screen (30 minutes)

You need these image files in the `/assets` folder:

| File | Size | Description |
|------|------|-------------|
| `icon.png` | 1024×1024 | App icon (no rounded corners — Apple adds them) |
| `splash.png` | 1284×2778 | Splash screen |
| `adaptive-icon.png` | 1024×1024 | Android icon |

**Free tool**: Go to **canva.com** → create a 1024×1024 design
- Dark background `#0D1117`
- Big 🏓 emoji or your logo
- Text: PickleRank
- Export as PNG → save as `icon.png`

For splash: same design, 1284×2778px.

Place both files in the `assets/` folder.

---

## STEP 6 — Configure App Identity (5 minutes)

Open `app.json` and update:

```json
"ios": {
  "bundleIdentifier": "com.yourname.picklerank"
}
```

Use reverse domain format. If your name is Abbad:
`com.abbad.picklerank`

This must be unique on the App Store — check it isn't taken.

---

## STEP 7 — Build for App Store (45 minutes, mostly waiting)

### 7a. Create Expo account
Go to **expo.dev** → Sign up free → remember your username

### 7b. Log in via terminal
```bash
eas login
```

### 7c. Configure EAS
```bash
eas build:configure
```
This updates your `eas.json` automatically.

### 7d. Build iOS
```bash
eas build --platform ios --profile production
```

First time, EAS will ask for your Apple Developer credentials.
It will handle certificates and provisioning profiles automatically.

Build takes 20-45 minutes. You get a download link when done.

### 7e. Submit to App Store
```bash
eas submit --platform ios
```

Follow the prompts. EAS uploads directly to App Store Connect.

---

## STEP 8 — App Store Connect Setup (1 hour)

1. Go to **appstoreconnect.apple.com**
2. Click **+** → New App → iOS
3. Fill in:
   - **Name**: PickleRank
   - **Bundle ID**: com.yourname.picklerank (must match app.json)
   - **SKU**: picklerank-001
   - **Primary Language**: English

4. **App Information**:
   - Category: **Sports**
   - Age Rating: 4+ (no mature content)

5. **Description** (copy this):
```
PickleRank is the verified court leaderboard for pickleball players.

Track every match. See your ELO rating rise and fall. Compete with everyone at your court.

HOW IT WORKS:
• Start a match and get two PINs — one for your partner, one for opponents
• Everyone joins on-court using their PIN
• After the game, both teams submit scores independently
• Scores only count when both teams agree — no fake results
• Your ELO rating updates instantly on the leaderboard

FEATURES:
• Real-time court leaderboard
• ELO rating system (same as chess)
• Singles and doubles support
• Fraud-proof dual score confirmation
• Match history and win/loss record

The only pickleball leaderboard that actually works.
```

6. **Keywords**: pickleball, leaderboard, court ranking, sports tracker, elo rating

7. **Screenshots**: Use your iPhone simulator, take screenshots of each screen, upload 3-5 images

8. **Pricing**: Free

9. Submit for review → Apple takes 1-3 days

---

## UPDATING THE APP LATER

When you add features, bump the version in `app.json`:
```json
"version": "1.1.0",
"ios": { "buildNumber": "2" }
```

Then rebuild:
```bash
eas build --platform ios --profile production
eas submit --platform ios
```

---

## COMMON ERRORS

**"Module not found" on npm install**
→ Delete `node_modules` folder, run `npm install` again

**Supabase "permission denied"**
→ Check Row Level Security policies ran correctly in SQL Editor

**EAS build fails "no credentials"**
→ Run `eas credentials` to set up Apple certificates manually

**App rejected by Apple**
→ Most common reason: missing privacy policy URL
→ Create a free page at **notion.so** with your privacy policy, paste the URL in App Store Connect

---

## PRIVACY POLICY (required by Apple)

Create a Notion page with this text, make it public, paste the URL in App Store Connect:

```
PickleRank Privacy Policy

We collect: your name, email, match history, and ELO rating.
We do not sell your data to anyone.
We use Supabase to store your data securely.
You can delete your account by emailing [your email].
```

---

## COSTS SUMMARY

| Item | Cost |
|------|------|
| Apple Developer Account | $99/year |
| Supabase | Free (up to 50,000 users) |
| Expo / EAS | Free (up to 30 builds/month) |
| App hosting | Free |
| **Total to launch** | **$99** |

---

## YOU'RE DONE

Once approved, share the App Store link at your court.
The leaderboard is live. Go get ranked.
