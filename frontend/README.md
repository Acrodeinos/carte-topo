# Application Carte Topo (Expo / React Native)

```bash
npm ci
npm test
npm run typecheck
npm run lint
npx expo start        # w = Web, a = Android, i = iOS
```

- MapLibre natif demande une build de développement (`npx expo run:android|ios` ou EAS), pas Expo Go.
- `.env` est régénéré par les scripts de lancement avec les seules variables `EXPO_PUBLIC_*` et `PORT`.
- Émulateur Android : `localhost` est automatiquement remplacé par `10.0.2.2`.

Référence : [`../docs/frontend.md`](../docs/frontend.md).
