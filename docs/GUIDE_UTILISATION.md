# Guide d'utilisation pas à pas

Ce guide s'adresse à quelqu'un qui n'a jamais lancé un projet de ce type. Compte environ 15 minutes la première fois.

## 1. Installer Node.js (une seule fois)

1. Aller sur **nodejs.org** et télécharger la version **LTS** (26 ou plus récente ; 24 convient aussi).
2. Installer comme un logiciel classique, en laissant les options par défaut.
3. Vérifier : ouvrir un terminal et taper `node --version`. Le numéro doit commencer par **24** ou plus (par exemple `v26.13.1`).

> Ouvrir un terminal : sous Windows, clic droit dans le dossier du projet → **« Ouvrir dans le terminal »**. Sous Mac, clic droit sur le dossier → **« Nouveau terminal au dossier »**.

## 2. Lancer l'application sur ton ordinateur

1. Dézipper le fichier `wecandeal-prototype-niveau1.zip`. Tu obtiens un dossier `wecandeal-prototype`.
2. Ouvrir un terminal **dans ce dossier**.
3. Taper : `npm install` puis Entrée. Attendre la fin (une minute environ, uniquement la première fois).
4. Taper : `npm run dev` puis Entrée.
5. Ouvrir dans le navigateur l'adresse affichée, en général **http://localhost:5173**.

L'animation de lancement se joue (mains, puis « WeCanDeal », puis le slogan). Touche l'écran pour la passer.

Pour arrêter l'application : dans le terminal, **Ctrl + C**.

## 3. Voir l'application sur ton téléphone

1. Brancher l'ordinateur et le téléphone sur le **même Wi-Fi**.
2. Taper `npm run dev:phone` au lieu de `npm run dev`.
3. Le terminal affiche une ligne « Network » (par exemple `http://192.168.1.20:5173`). La saisir dans le navigateur du téléphone.

> L'installation sur l'écran d'accueil et les notifications exigent une adresse sécurisée (https). Pour les tester, utilise la mise en ligne gratuite ci-dessous.

## 4. Mettre l'application en ligne gratuitement (GitHub Pages)

Tu obtiens un lien à partager, du type `https://ton-nom.github.io/wecandeal-prototype/`.

1. Créer un compte sur **github.com** puis un **nouveau dépôt** nommé par exemple `wecandeal-prototype` (laisser vide, sans README).
2. Dans le terminal, dans le dossier du projet, taper (en remplaçant `TON-NOM` par ton nom d'utilisateur GitHub) :

```bash
git init
git add .
git commit -m "Prototype WeCanDeal niveau 1"
git branch -M main
git remote add origin https://github.com/TON-NOM/wecandeal-prototype.git
git push -u origin main
```

3. Sur GitHub, ouvrir le dépôt : **Settings → Pages → Source : GitHub Actions**.
4. Onglet **Actions** : attendre la coche verte du workflow « Mise en ligne (GitHub Pages) » (2 minutes environ).
5. Le lien apparaît dans **Settings → Pages**. Ouvre-le sur ton téléphone : le navigateur propose **« Ajouter à l'écran d'accueil »**.

À chaque nouvel envoi de code (`git push`), la mise en ligne se refait toute seule. Le workflow « CI » vérifie aussi les types et les tests.

## 5. Scénario de démonstration (10 minutes)

Aide-toi du bouton rond jaune (poignée de main) : un clic ouvre les onglets, tu peux le **glisser** où tu veux. Tout se trouve aussi dans **Profil → Paramètres** (« barre classique »).

1. **Accueil.** Parcours les annonces, filtre par quartier, ouvre une catégorie. Les enchères qui se terminent bientôt sont en haut.
2. **Visiteur sans compte.** Ouvre la fiche d'un téléphone : photos par angle, vidéo muette, **facture masquée** (nom et adresse noircis). Touche « Faire un deal » : il faut se connecter.
3. **Achat (compte Amina).** « Faire un deal » → paiement MTN ou Orange simulé (coche « simuler un échec » pour voir l'erreur et le réessai) → écran du deal avec la **frise** → onglet **Remise** : QR et **code à 8 caractères**, avec la consigne de ne le donner qu'après vérification.
4. **Messagerie.** Onglet Messagerie : essaie d'écrire un numéro de téléphone, même en lettres (« six neuf un… »). Le message est **bloqué**.
5. **Remise (compte Paul).** Profil → Changer de compte → Paul. Ouvre le deal, onglet Remise : un mauvais code est refusé, le bon libère les fonds → **« Deal conclu »**. Reviens sur Amina pour noter le vendeur et clôturer : la messagerie se referme.
6. **Règles automatiques.** Profil → Outils de démonstration. Sur le deal en cours d'Amina (montre Casio), clique **+48 h** : remboursement automatique (vendeur absent). Variante : en tant que Paul, « J'ai livré (sans code) » puis **+24 h** : libération automatique.
7. **Enchère.** Ouvre « Tecno Camon 20 (enchère) » : mise trop basse refusée, palier de +10 %, acompte de 50 %. Fais **+4 h** : l'enchère se ferme, le gagnant a 24 h. Fais **+25 h** : le gagnant défaillant perd 10 % de son acompte (5 % vendeur, 5 % plateforme), son compte est bloqué, le deuxième enchérisseur devient gagnant.
8. **Vendre (compte Paul ou Amina).** Assistant en 7 étapes avec brouillon enregistré. Mets un numéro dans la description : l'annonce est **refusée automatiquement**. Sinon elle passe « En vérification » ; le bouton de démonstration la fait valider par la modération.
9. **Boutique.** Compte Mireille : *Ma boutique* (chiffres, abonnement, vitrine). Compte Amina : crée une boutique (vérifie d'abord l'identité dans le profil) → **premier mois gratuit**, une seule fois.
10. **Litige et back-office.** Amina ouvre un litige sur un deal en cours. Compte administrateur : *Back-office → Litiges* (demander des preuves, trancher), *Paiements* (grand livre, séquestre) et le **rapprochement sans écart** sur le tableau de bord.

Pour tout remettre à zéro : **Profil → Outils de démonstration → Réinitialiser la démo**.

## 6. Problèmes fréquents

| Symptôme | Solution |
|---|---|
| `node` ou `npm` « introuvable » | Fermer et rouvrir le terminal après l'installation de Node.js. |
| `npm install` affiche des erreurs de version | Vérifier `node --version` (il faut 24 ou plus). |
| La page reste blanche | Ouvrir l'adresse exacte affichée par `npm run dev` ; essayer `Ctrl + F5`. |
| Le téléphone n'ouvre pas l'adresse « Network » | Même Wi-Fi ? Pare-feu de l'ordinateur à autoriser pour Node.js. |
| Les données semblent bizarres | Profil → Réinitialiser la démo (ou vider les données du site dans le navigateur). |
| La mise en ligne échoue | Vérifier Settings → Pages → Source : **GitHub Actions**, puis relancer le workflow depuis l'onglet Actions. |
