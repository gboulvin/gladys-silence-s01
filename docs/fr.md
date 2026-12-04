# Silence S01

Suivez votre scooter électrique Silence S01 dans Gladys Assistant.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes, cherchez **Silence S01** et cliquez sur **Installer**.

## Configuration

Renseignez l'e-mail et le mot de passe de votre compte de l'application Silence, ainsi que la **clé d'API de l'application** : la clé Firebase publique intégrée à l'application Silence, publiée par le projet communautaire [homeassistant-silence](https://github.com/lorenzo-deluca/homeassistant-silence). Utilisez **Tester la connexion**, puis enregistrez. L'intégration est en lecture seule : elle n'envoie jamais de commande au scooter et n'est pas affiliée à Silence.

## Appareils

Un appareil par scooter : niveau de batterie, autonomie, température de la batterie, compteur kilométrique, vitesse, charge, alarme et état. Ajoutez-le depuis la découverte. Le cloud est lu toutes les 5 minutes par défaut (1 minute minimum).

## Scènes et tableaux de bord

Déclencheurs : *Charge démarrée*, *Charge terminée*, *Alarme déclenchée*, *Batterie faible* (seuil dans la configuration). Action : *Actualiser le scooter*, qui renvoie niveau de batterie, autonomie et charge. Widget : *État du scooter* (batterie, autonomie, compteur, état, alarme, dernière position, bouton d'actualisation) pour le premier scooter du compte.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-silence-s01/issues).
