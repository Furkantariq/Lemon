# Lemon

Expo (**expo-router**) app: multi-step **academic profile** wizard, Firestore **`lemon_progress`** draft sync (**`lib/firebaseProgress`**, **`lib/progressApi`**), local persistence (**`lib/persist`**) and **Records** cards (**`lib/personRecords`**).

## Setup

```bash
npm install
cp .env.example .env   # fill EXPO_PUBLIC_FIREBASE_* from Firebase Web app config
npx expo start
```

Firestore rules starter: **`firestore.rules.example`**.

## Scripts

```bash
npx expo start
npx expo start --clear   # after .env changes
eas build --profile preview --platform android
```
