# Pense-bête

Petite fenêtre de bureau pour noter et suivre ses tâches. Indépendante de BoutiqueStock.

**Lancer (Windows) :** double-cliquer sur `demarrer-pense-bete.bat`. Il faut Node.js 22.12 ou plus récent ;
le premier lancement télécharge Electron (connexion Internet nécessaire), les suivants fonctionnent hors ligne.

- La croix masque la fenêtre. L'icône près de l'horloge la rouvre ; clic droit pour quitter.
- L'épingle garde la fenêtre au-dessus des autres.
- Le menu règle la couleur du papier et l'ouverture au démarrage de Windows.
- À l'échéance d'une tâche, une notification s'affiche et la fenêtre réapparaît, tant que l'application est ouverte ou masquée.

Les tâches sont enregistrées sur l'ordinateur dans `%APPDATA%\Pense-bête\taches.json`.

Tests : `npm test`
