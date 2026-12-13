# Grillzv

Marchés de prédiction Oui / Non, réglés en ETH, sur **Robinhood Chain**.
N'importe qui crée un marché ; un market maker automatique fixe les prix ; l'admin déclare le résultat ; les gagnants réclament 1 ETH par part.

```
contracts/GrillzvMarkets.sol   le smart contract (un seul fichier, sans dépendance)
web/                           le site (HTML/CSS/JS statique, aucun build)
  config.js                    ← réseau + adresse du contrat (le seul fichier à modifier)
scripts/                       compile, déploiement, serveur local
test/                          tests du contrat
```

## 1. Lancer le site en local

```bash
npm install
npm run web          # → http://localhost:5173
```

Le site (en anglais) n'affiche **que des données réelles lues dans le contrat** : aucun marché d'exemple, aucun faux solde.
Tant qu'aucune adresse de contrat n'est renseignée dans `web/config.js`, il indique « Not deployed » et propose de déployer.

## 2. Passer sur le testnet Robinhood Chain

| | Testnet | Mainnet |
|---|---|---|
| Chain ID | 46630 | 4663 |
| RPC | https://rpc.testnet.chain.robinhood.com | https://rpc.mainnet.chain.robinhood.com |
| Explorateur | https://explorer.testnet.chain.robinhood.com | https://robinhoodchain.blockscout.com |
| Faucet | https://faucet.testnet.chain.robinhood.com | — |

**Le plus simple — depuis le site :** ouvre le site, clique « Deploy the contract », puis
connecte ton wallet (MetaMask, Robinhood Wallet…), récupère de l'ETH de test au faucet, clique « Déployer ».
Le site ajoute le réseau à ton wallet tout seul.

**Ou en ligne de commande :**

```bash
PRIVATE_KEY=0x... npm run deploy:testnet
```

Dans les deux cas, colle ensuite l'adresse obtenue dans `web/config.js` :

```js
contracts: { 46630: "0xTonAdresse", 4663: "" },
```

### Questions par défaut

`web/config.js` contient une liste `defaultMarkets` (8 questions avec leurs règles et dates). Ce ne sont pas des marchés tant qu'elles ne sont pas ouvertes on-chain :

- page « Deploy », étape 4 : ouvre toutes les questions en une transaction (liquidité au choix, 0,005 ETH par marché par défaut) ;
- ou `CONTRACT=0x... PRIVATE_KEY=0x... npm run seed:testnet` ;
- elles sont aussi proposées en un clic sur la page d'accueil et la page « Create ».

Le wallet qui déploie devient **l'admin** : lui seul déclare les résultats et retire les frais protocole.

## 3. Mettre le site en ligne

Le dossier `web/` est un site statique : dépose-le tel quel sur Vercel, Netlify, Cloudflare Pages ou GitHub Pages.

## Comment ça marche

- **Créer** : le créateur pose une question, une date de clôture, et dépose de l'ETH (la liquidité). Le marché démarre à 50 %.
- **Trader** : acheter du Oui fait monter son prix, en vendre le fait baisser (market maker à produit constant,
  comme Uniswap, sur les parts Oui/Non). Le prix du Oui = la probabilité affichée.
- **Takes** : à l'achat, on peut joindre un avis public de 140 caractères, enregistré on-chain avec le montant misé.
- **Heat** : les marchés sont classés par ETH échangé sur 24 h, calculé depuis le flux de trades du contrat.
- **Leaderboard** : classement des traders et des créateurs, lu dans le contrat.
- **Frais** : 2 % par trade — 1 % au créateur du marché, 1 % au protocole (réglable par l'admin, 5 % max chacun,
  et jamais rétroactif).
- **Résoudre** : l'admin déclare Oui, Non, ou Annulé (chaque part est alors remboursée 0,5 ETH).
  Si l'admin ne fait rien pendant 30 jours après la clôture, n'importe qui peut annuler le marché : les fonds ne restent jamais bloqués.
- **Réclamer** : une part gagnante = 1 ETH. Le créateur récupère aussi la liquidité restante.
- Chaque part est couverte 1:1 par de l'ETH dans le contrat ; les tests vérifient qu'après tous les retraits le solde du contrat retombe à zéro.

## Développement

```bash
npm run chain        # chaîne locale (Hardhat) sur http://127.0.0.1:8545
npm test             # tests du contrat (dans un 2e terminal)
npm run compile      # recompile le contrat et régénère web/contract.js
npm run deploy:local # puis ouvre http://localhost:5173/?chain=31337
```

## À savoir avant le mainnet

- Le contrat est testé mais **non audité**. Fais-le relire avant d'y mettre de l'argent réel.
- La résolution repose sur la confiance dans l'admin (un seul wallet). Utilise au minimum un multisig.
- Les marchés de prédiction avec de l'argent réel sont réglementés dans beaucoup de pays (jeux d'argent / dérivés) : renseigne-toi sur ce qui s'applique à toi et à tes utilisateurs.
