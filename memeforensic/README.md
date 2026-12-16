# MemeForensic

Site de présentation de MemeForensic, une infrastructure d'investigation blockchain spécialisée dans les memecoins (Solana d'abord).

Le site reprend l'intégralité du document de cadrage (`MASTER_PROMPT.md`) : les huit moteurs, le système de preuves, l'infrastructure, la sécurité, la feuille de route et la mission immédiate.

## Structure

```
index.html          la page
css/site.css        styles
js/site.js          grain, apparitions, navigation, schéma de traçage du hero
fonts/              Instrument Serif, Schibsted Grotesk, Geist Mono (auto-hébergées, licence OFL)
img/mark.svg        icône
MASTER_PROMPT.md    document source
```

Site statique, sans dépendance ni étape de build. Pour le voir en local :

```
python3 -m http.server 8000
```

## À savoir

Le schéma animé du hero est une illustration : les adresses et les montants sont fictifs. Aucune fonctionnalité n'est présentée comme disponible ; le projet est en phase de fondations.
