# WeCanDeal – prototype niveau 1

> **On fait un deal ?** La place de marché de l'occasion pensée pour le Cameroun.

Ce dépôt contient le **prototype niveau 1** de WeCanDeal : une application web installable (PWA), **cliquable de bout en bout**, avec des **données fictives** et un **paiement simulé**. Elle sert à valider le design et les parcours, et à faire une démonstration. Elle ne manipule **jamais d'argent réel** et ne contient **aucun vrai utilisateur**.

Le cahier des charges complet (règles de gestion RG-01 à RG-22, écrans, statuts, données, sécurité) est livré à part dans le PDF « WeCanDeal – Dossier investisseur et Cahier des charges ». Ce dépôt en implémente la partie visible et les règles métier.

## Démarrage rapide

Prérequis : **Node.js 24 ou plus récent** (version recommandée : **26, LTS**). Rien d'autre à installer.

```bash
npm install      # installe les pièces nécessaires (une seule fois)
npm run dev      # lance l'application sur http://localhost:5173
```

Pour l'ouvrir sur un téléphone connecté au même Wi-Fi : `npm run dev:phone`, puis ouvrir l'adresse « Network » affichée.

Le pas-à-pas pour débutant (installation, mise en ligne gratuite, scénarios de démonstration) est dans **[`docs/GUIDE_UTILISATION.md`](docs/GUIDE_UTILISATION.md)**.

## Comptes de démonstration

La page **Profil → Changer de compte** (ou l'écran de connexion) propose :

| Compte | Rôle | À essayer |
|---|---|---|
| Amina Ngo | Acheteuse | Acheter, enchérir, ouvrir un litige, créer une boutique |
| Paul Essomba | Vendeur ordinaire (niveau 2) | Valider une remise avec le code, booster une annonce |
| Mireille Tchoua | Boutiquière (niveau 4) | Ma boutique, abonnement, commission à 5 % |
| Harold (administrateur) | Administrateur | Back-office complet, rapprochement du séquestre |

Le bouton de démonstration de l'assistant de publication (« faire valider par la modération ») utilise temporairement le compte de la modératrice, puis revient à ton compte.

## Ce qui est réel et ce qui est simulé

| Élément | Dans le prototype |
|---|---|
| Règles métier (commissions, enchères, pénalité, libération et remboursement automatiques, niveaux, filtre anti-contournement, grand livre) | **Réelles**, codées et testées |
| Interface, navigation circulaire, animations, 13 écrans, back-office | **Réels** |
| Paiement MTN MoMo / Orange Money | **Simulé** (attente, succès, échec avec réessai) |
| Vérification du compte Mobile Money et de l'identité | **Simulée** (bouton) |
| Suppression du fond des photos | **Simulée** (illustrations « sans fond ») |
| Vidéo « filmée dans l'application » | Caméra sur téléphone (attribut `capture`) ; sur ordinateur, sélecteur de fichier |
| Carte du rendez-vous | Schéma + lien vers Google Maps |
| Scan du QR de remise | Saisie du code ou bouton « simuler le scan » |
| Notifications | Dans l'application uniquement (pas de notification push ni d'e-mail) |
| Alertes de recherche | Enregistrement de la recherche (pas d'envoi d'alerte) |
| Base de données | Aucune : données enregistrées dans le navigateur (`localStorage`) |
| Heure | Temps réel, avec **outils de démonstration** (+1 h, +24 h, +48 h, +7 jours) pour déclencher les règles automatiques |

> Le code de remise est stocké en clair dans les données de démonstration. Dans le produit réel, il est stocké chiffré (cahier des charges, B8).

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run dev:phone` | Idem, accessible depuis un téléphone du même réseau |
| `npm test` | Lance tous les tests (logique, état, interface) |
| `npm run typecheck` | Vérifie les types TypeScript |
| `npm run build` | Vérifie les types puis construit l'application dans `dist/` |
| `npm run preview` | Sert le dossier `dist/` pour un contrôle final |
| `npm run check` | Types + tests + construction (à lancer avant de publier) |

## Tests

Trois niveaux de tests automatiques (Vitest) :

- **Logique métier** (`src/tests/rules.test.ts`, `orders.test.ts`, `auctions.test.ts`) : tarifs, paliers d'enchère en entiers, pénalité 5 % / 5 %, remise par code, libération après 24 h, remboursement après 48 h, litiges, niveaux, filtre des numéros déguisés, équilibre du grand livre.
- **État de l'application** (`src/tests/reducer.test.ts`) : parcours complets (achat, remise, avis, litige, enchère avec défaillance et bascule, boutique, boost, modération) avec un invariant : *l'argent en séquestre est toujours égal aux commandes actives plus les acomptes d'enchères en cours*.
- **Interface** (`src/tests/app.test.tsx`) : affichage de tous les écrans pour chaque rôle, menu circulaire, paiement simulé jusqu'au code de remise, blocage d'un numéro dans la messagerie, refus d'accès au back-office.

Le workflow `.github/workflows/ci.yml` rejoue types, tests et construction à chaque envoi de code, sur Node 24 et Node 26.

## Mise en ligne gratuite (GitHub Pages)

1. Créer un dépôt sur GitHub et y envoyer le contenu de ce dossier (voir le guide).
2. Dans le dépôt : **Settings → Pages → Source : GitHub Actions**.
3. À chaque envoi sur la branche principale, `.github/workflows/deploy.yml` teste, construit et publie l'application à l'adresse `https://<utilisateur>.github.io/<dépôt>/`.

L'application utilise une base relative et un routage par `#`, donc elle fonctionne dans un sous-dossier sans réglage.

## Structure

```
src/
  domain/      règles métier pures (rules.ts, orders.ts) – sans interface, entièrement testées
  data/        catégories et données de démonstration
  store/       état de l'application (réducteur), persistance dans le navigateur
  components/  bouton circulaire, barre du haut, animation de lancement, cartes, composants communs
  screens/     accueil, recherche, fiche, vendre, paiement, deals, boutique, profil, back-office…
  tests/       tests automatiques
.github/workflows/   vérification (ci.yml) et mise en ligne (deploy.yml)
docs/                guide d'utilisation pas à pas
```

## Versions des outils (vérifiées le 28 novembre 2026)

| Outil | Version | Source de vérification |
|---|---|---|
| Node.js | 26.13.1 (LTS) ; Node 24 également pris en charge (`engines` : `>=24`) | Calendrier de versions Node.js, essais sur Node 24 et 26 |
| React / React DOM | 19.3.1 | Registre npm |
| React Router | 8.5.3 | Registre npm |
| Vite | 8.4.0 | Registre npm |
| TypeScript | 7.0.2 | Registre npm |
| Vitest / jsdom | 5.1.2 / 31.0.1 | Registre npm |
| vite-plugin-pwa | 2.0.0 | Registre npm |
| Actions GitHub | checkout v7, setup-node v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5 | Étiquettes publiées sur github.com/actions |

Les versions exactes installées sont figées dans `package-lock.json`.

## Limites connues du prototype

- La traduction anglaise couvre les écrans et les messages principaux ; quelques textes secondaires restent en français.
- Les données sont propres à chaque navigateur (pas de partage entre deux téléphones) : pour un test à deux, utiliser les comptes de démonstration dans le même navigateur.
- L'animation des mains du lancement est une illustration provisoire ; elle sera remplacée par le logo redessiné en vectoriel.
- Les textes juridiques (CGU, confidentialité) sont des résumés provisoires, à faire rédiger et valider par un juriste avant tout lancement.

## Et après ?

Le niveau 2 (vrais comptes, base PostgreSQL, serveur, règles appliquées côté serveur, paiement en mode test de l'agrégateur) n'est **pas** commencé : il suivra la décision sur l'hébergement et le financement (voir le cahier des charges, B14 et B15).
