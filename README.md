# BuildLedger Client (Expo SDK 58 Mobile App)

React Native (Expo SDK 58 / React Native 0.88.1) TypeScript mobile application for managing the entire house construction lifecycle.

## Highlights

- **Expo SDK 58 + Expo Router**: File-based navigation (`src/app/`) with 5 bottom tabs (**Home**, **Sections**, **Timeline**, **Money**, **More**) and dedicated 9-tab **Section Detail** experience.
- **Authoritative Design System**: Centralized theme tokens (`src/theme/tokens.ts`) supporting Light, Dark, and System modes (`#EE8E46` primary, `#4E8BC3` accent, Light `#FFFFFF`/`#F7F8FA`, Dark `#15191F`/`#1C222B`/`#202731`).
- **Typography Hierarchy**: Distinct font families — `Outfit` for Titles, `Plus Jakarta Sans` for Subtitles, and `Inter` for body, metrics, and UI text.
- **Offline-First Site Usage**: Queues sections, daily logs, stoppages, purchases, expenses, payments, and site photos locally when offline, and syncs idempotently when connectivity returns.
- **Cloudinary Media & Receipts**: Camera, gallery, and PDF document picker integrated with signed private Cloudinary storage.

## Setup

```bash
npm install
cp .env.example .env
# Set EXPO_PUBLIC_API_BASE_URL to your backend API host (e.g. http://192.168.x.x:4000/api/v1)
npx expo start
```

### Typecheck & Tests

```bash
npm run typecheck
npm test
```

### EAS Production Builds

```bash
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile production
```

## Separate Repository

This `client/` directory maintains its own independent Git repository (`client/.git`).
