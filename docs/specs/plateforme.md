# Spécifications non implémentées

> ⚠️ **Rien ici n'existe dans le code.** Héritage du socle « The Universal Stack » ; à reprendre seulement si
> le produit en a besoin. **Maj :** 2026-11-30

## Comptes et sécurité
- Connexion sans mot de passe (code PIN ou lien magique), hachage Argon2/Bcrypt, sessions en cookie `HttpOnly`.
- Propriétaire des repères, limitation de débit par adresse. *(Prioritaire si l'API doit être exposée.)*
- Suppression de compte par anonymisation, sans cascade sur l'historique.

## Modèle de données
- Enveloppe d'entité : `{ source, external_id, type, label, summary, relations, metadata, completeness }`.
- Attributs polymorphes `(target_type, target_id)` ; prestataire `(provider_type, provider_id)`.
- Machine à états avec historique immuable ; modification d'un accord validée par les deux parties.
- Hiérarchies récursives (`WITH RECURSIVE`).

## Collecte
- Rafraîchissement en arrière-plan d'un cache périmé, `ETag`/`304`, filtre de Bloom, mutualisation des requêtes.
- Relations entre entités, état de synchronisation par source, fusion sans écraser les enrichissements locaux.

## Web et interface
- URL sémantiques `entity/[type]/[slug]`, plan du site, données structurées, balises de partage.
- Navigation par ancres avec fil d'Ariane, squelettes sans décalage de mise en page.
- Thème clair « verre empilé » (remplacé dans Carte Topo par la charte olive/ambre).
