# SPIRO AI Mobile - Developer Memory

## Current State
- Project initialized using Expo (TypeScript).
- Dependencies installed: Redux Toolkit, Redux Persist, React Navigation, NativeWind, Lucide React Native.
- Folder structure `src/` has been scaffolded perfectly mirroring the web app (`For Dynanesh`).
- Static assets (Types, Data, Services, Utils, Config, Store) copied from the web app.

## Next Steps
- Adapt `store.ts` to use `@react-native-async-storage/async-storage` instead of localStorage for Redux Persist.
- Setup the core UI components (Button, Card, Input) in `src/components` using NativeWind.
- Setup React Navigation inside `App.tsx` matching the routes defined in the web app's React Router.
- Start migrating the individual pages one by one (converting `div` to `View`, `span/p` to `Text`, etc.) without losing functionality.
