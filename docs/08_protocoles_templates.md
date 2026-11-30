# 08 — Protocoles d'Ingénierie & Modèles Documentaires

> **Chapitre 8** | **Statut :** Référence & Modèles | **Maj :** 2026-11-27

## 1. Protocole Stratégique « Copier et Faire Mieux »

**Objectif :** améliorer `realstack` en analysant des dépôts open source concurrents sans jamais altérer son ADN (légèreté, full-TS, local-first, souveraineté).

### 4 Piliers
1. **Humilité analytique :** chaque concurrent a probablement mieux résolu au moins 1 problème.
2. **Synthèse sélective :** prélever uniquement la haute valeur ajoutée (anti *feature bloat*).
3. **Règle d'or de l'ADN :** élever notre projet, jamais créer un clone hybride.
4. **Transmutation :** adapter à nos conventions, simplifier, mieux tester et documenter que l'original.

### Workflow en 5 Phases
1. **Audit interne :** forces (ADN), dettes/bugs, frictions UX/DX de `realstack`.
2. **Extraction concurrentielle (6 axes par dépôt $C_i$) :** Architecture/Patterns, Fonctionnalités clés, DX/Onboarding, Robustesse/Cas limites, Performance/Cache, Qualité/Tests/CI.
3. **Gap Analysis & Score de priorité :**
   $$S = \frac{I \times A}{E}$$
   - $I \in [1, 10]$ : Impact utilisateur / correction critique.
   - $A \in [1, 10]$ : Alignement ADN (**rejeter si $A < 5$**).
   - $E \in [1, 10]$ : Effort / coût de maintenance.
4. **Design d'intégration :** unifier nativement, corriger les défauts d'API du concurrent, **zéro dépendance superflue**.
5. **Exécution incrémentale :** 1 amélioration atomique à la fois + tests de non-régression + mise à jour docs.

### Garde-fous stricts
- **Licences :** vérifier `MIT`/`Apache-2.0`/`BSD`/`GPL`. Ne jamais copier du code `GPL`/`AGPL` dans un projet permissif ; réimplémenter les concepts de zéro.
- **No Bloat :** rejeter toute feature servant 5 % des utilisateurs pour +50 % de complexité.
- **Cohérence :** le code final doit sembler écrit par un seul architecte senior.

### Format obligatoire du rapport d'audit
```markdown
### 1. Diagnostic Actuel
- **Identité & Forces :** ...
- **Défauts & Manques :** ...
### 2. Synthèse Concurrentielle (Harvesting)
- **[Concurrent] :** [Qualité] → *Corrige / Apporte : [Lien]*
### 3. Plan Priorisé (« Faire Mieux »)
| Prio | Amélioration | Source | Comment faire mieux | Score S |
### 4. Prochaine Action Immédiate
[Première implémentation atomique proposée]
```

---

## 2. Modèle de Documentation de Fonctionnalité

Pour documenter une nouvelle grande fonctionnalité (auth, recherche spatiale, discussions/paniers, sync offline, SEO), enrichir le chapitre correspondant ou créer un chapitre numéroté (`09_<slug>.md`) en respectant ces **10 sections obligatoires** (format dense, sans prose superflue) :

```markdown
# XX — [Nom de la fonctionnalité]
> **Chapitre XX** | **Statut :** [SPEC] / [IMPL] | **Maj :** AAAA-MM-JJ

## 1. Objectif (1–2 phrases)
## 2. Portée (Inclus / Exclus)
## 3. Flux de données (Entrée → Validation → Cache/DB → Externe → Normalisation → Persistance → Sortie)
## 4. Structures (Tables, colonnes, index, types, clés)
## 5. Modules réutilisables (Chemin | Type | Responsabilité)
## 6. États & Erreurs (`loading`, `partial`, `success`, `empty`, `error`, reprise)
## 7. Performance & Sécurité (Limites, TTL, secrets, appareils modestes)
## 8. Tests (Unitaires, intégration, non-régression)
## 9. Fichiers concernés (Chemins réels)
## 10. Statut & Prochaines étapes (`- [ ] ...`)
```

## 3. Checklist de Synchronisation Fin de Session

- [ ] Code conforme à [02_regles_ia_pieges.md](./02_regles_ia_pieges.md) (fichiers ≤ 100 lignes, tests verts).
- [ ] Chapitre technique touché (`01`–`06`) aligné sur le code réel (`[IMPL]` vs `[SPEC]`).
- [ ] [07_avancement_tests.md](./07_avancement_tests.md) mis à jour (étapes achevées + validations).
- [ ] Tout nouveau piège résolu ajouté au registre de [02_regles_ia_pieges.md](./02_regles_ia_pieges.md).
- [ ] Tout nouveau chapitre inscrit dans [00_sommaire.md](./00_sommaire.md) et `README.md`.
