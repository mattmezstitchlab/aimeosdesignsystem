# AIME® · Mémoire vivante

## Comparaison des deux pièces

Les deux fichiers ont le même titre et les **1 793 premiers octets** identiques. Ce ne sont pas deux versions identiques. La comparaison porte sur tous les octets et toutes les lignes, y compris le contenu des images et des blocs de données. Aucun des scripts reçus n’est évalué, chargé dans une iframe ou intégré à la page.

| Pièce · SHA-256 | Taille | Résultat |
| --- | ---: | --- |
| `1798334783109_2p5dx3htr.html` · `dba3eb84a85b151827fb9eade7b54f8246b8cd7c778723d7a481127b929d9102` | 247 144 octets | Fiche, un portrait, trois moments musicaux, témoignages, distinctions, publications et formulaire de démonstration. Aucune chronologie. |
| `1798335990953_k8jkcr4kt.html` · `d11d65bc2e542235145dfc666c4b47d15a6a6d0c26ec707cbcd6706b17085283` | 418 034 octets | Même fiche, lien Parcours, introduction, second portrait et éditeur. Dans le JSON : 15 lignes dont **14 visibles**, plus une ébauche marquée privée. |

Dans la seconde pièce, les ajouts concernent le style (lignes 4 à 8), la navigation et la signature (10 et 14), la chronologie avec les outils d’édition (26 à 65) puis le ciblage du formulaire et l’éditeur (73 à 111). Les huit synthèses, leurs notes et dates, le déroulé musical, les liens de la fiche et les deux années Zankyou sont communs. Le formulaire de la source ne transmettait rien : il n’est pas un service de dossiers.

**Photographies.** Les octets WebP sont conservés sans réencodage. `identites/matt-mez-sax.webp` (1 759 × 2 000, 179 206 octets) est commun aux deux pièces. Le second original, `identites/matt-mez-parcours.webp` (2 048 × 1 365, 118 370 octets ; SHA-256 `ff50e16b1fe90580e3a0f0a68f7b9c63d31b10f23a1976145e1e8bd2af0214c8`), porte le crédit Anthony Pestel dans la pièce. Les chapitres n’ont **aucune photo individuelle**, vidéo ni pièce justificative jointe. Les reportages sont des liens, pas des photos libres de droits. Aucun visuel de remplacement. Vérifier les autorisations de diffusion sur les deux portraits, les textes, les témoignages, les marques et les personnes citées. La référence CIRCLE + guide le tracé des connexions ; elle n’est pas intégrée comme image de fond.

Pour reproduire le rapprochement avec les deux originaux en main, dans une copie de travail avec Python et Pillow : `python3 -B tools/parcours.py chemin/ancienne.html chemin/nouvelle.html`. Le script vérifie les deux empreintes et le premier portrait déjà extrait, puis régénère le deuxième WebP et le catalogue lisible. La compilation et les tests n’exigent aucun HTML d’origine.

## Chapitres et origine

Le sommaire reprend les titres, textes, périodes et l’ordre **de la source**, sans créer de dates à partir des âges ou des périodes narratives. Les 14 thèmes demandés y figurent. Les facettes de navigation sont des index éditoriaux des récits, pas des diplômes ou des qualifications supplémentaires. Les métiers de graphiste, de directeur artistique et de concepteur UX/UI sont indiqués par le fondateur ; aucune fonction déclarée ne confère d’accès à un compte.

| N° | Titre de la pièce | Nature et référence fournie |
| --- | --- | --- |
| 01 | Grandir à Comines | Biographie · Copains d’avant |
| 02 | Un son dans la cuisine | Biographie · Partyflock. Candy Dulfer est évoquée à la radio, pas comme professeure. |
| 03 | Ma première exposition | Récit personnel · 1999 |
| 04 | Le graphisme à Saint-Luc | Biographie · Bandsintown. Ce lien n’est pas un justificatif de diplôme. |
| 05 | Relier les générations | Récit personnel · mémoire intergénérationnel |
| 06 | New York, le jazz et l’image | Biographie · Partyflock |
| 07 | Les premières formations | Biographie · Partyflock |
| 08 | Matt Mez Sax et Boatpeople | Publication · Lille La Nuit |
| 09 | BELIVE, pour les enfants hospitalisés | Publication · interview Zougla et témoignage BELIVE Fashion Show, deux liens distincts |
| 10 | Deux distinctions Zankyou | Publication · Scènes de Mariage, même référence que la fiche ; 2018 et 2019. Pas de troisième récompense documentée. |
| 11 | Un concert pour mes voisins | Publication · EditionSQSB, Le Club de Mediapart, déjà référencé par la fiche |
| 12 | Du saxophone au disque | Publication · Apple Music |
| 13 | La naissance de LE MONDE AIME | Récit personnel · présidence déclarée, pas de mandat vérifié |
| 14 | Une capsule pour relier les talents | Récit personnel · conception d’AIME® |

Cinq biographies, cinq publications et quatre récits personnels. Onze citations dans dix chapitres renvoient à neuf URL distinctes, dont deux déjà dans la fiche. Les dix URL de la fiche et les sept supplémentaires donnent **17 URL distinctes** au total. Les références partagées sont résolues par clé. Elles n’ont pas été validées indépendamment lors de cette comparaison. La date de publication d’un avis n’est pas une date de contrôle. Voir `SOURCES.md` pour le statut des avis et des liens.

**Ébauche privée.** Son texte et son titre ne sont ni dans le catalogue, ni dans les tests, ni dans le ZIP. La personne autorisée peut la récupérer localement : Mon parcours → Sauvegarde → choisir le second HTML d’origine → Ajouter seulement les brouillons manquants → confirmer. Le premier fichier n’a pas de bloc de chapitres et n’est pas importable. Le parcours de référence est en lecture seule ; l’import travaille uniquement dans l’espace choisi et ne remplace pas l’original.

## Du document à l’application

- Le fichier source utilisait une liste éditable, une boîte de dialogue, un cache navigateur, le déplacement par flèches et deux téléchargements HTML. La reprise ne lit pas cet ancien cache : pour les modifications faites dans l’ancien document, importer **sa version modifiable enregistrée**, pas une copie de lecture. Seul le bloc JSON de chapitres est interprété.
- Les projets existants n’ont rien à migrer. La mémoire est facultative dans `Project.parcours` : `entries` pour l’ordre et le contenu, `work` pour la saisie non finalisée. L’enregistrement emprunte la révision et la transaction du projet actif dans `aime-living-v1 / projets`. Un brouillon ne remplace pas le chapitre en lecture. Les pièces déjà présentes sont référencées pendant l’édition. En cas de conflit, ne pas écraser l’autre onglet.
- L’auteur peut compléter une date approximative, saisir un récit et des précisions, relier un document de ME, une prestation de AI ou un chapitre par identifiant, joindre et créditer un média. Les références internes ne sont pas des copies de pièces ou de devis. Le journal ne contient pas le texte des chapitres. Masquer, archiver ou restaurer ne reconduit pas les autorisations. Supprimer enlève le chapitre de la mémoire active et détache ses liens ; cela ne supprime pas une sauvegarde déjà téléchargée.
- La lecture éditoriale et le graphe utilisent la même sélection. Le curseur suit l’ordre choisi, sans tri automatique qui déplacerait les dates imprécises. Le cumul s’arrête au chapitre courant. Les propositions locales sont fondées sur des mots du récit et les rapprochements sur des champs explicites. Elles peuvent se tromper. Un doublon ou une contradiction appelle une relecture, pas une fusion automatique. Un lien n’envoie rien et n’accorde aucun rôle.
- L’aperçu de lecture et le fichier HTML sans script partent de la même projection. Seuls les textes expressément choisis et les médias individuellement autorisés et crédités y entrent. Ni PDF, ni références privées de ME, ni données de saisie, ni archives. Les champs libres, les noms cités et les métadonnées d’un média autorisé restent sous la responsabilité de l’auteur. La copie n’est pas révocable.
- `parcours-aime.json` est une sauvegarde **privée en clair** du parcours. `parcours-lecture.html` est une lecture non modifiable par l’application. Pour emporter aussi les autres documents du projet, préférer la sauvegarde complète `.aime` dans ME. Sur un autre espace, l’import du parcours seul détache les identifiants de documents et de prestations. La reprise désactive les liens et les droits de copie. Un remplacement propose d’abord un téléchargement de sauvegarde ; vérifier qu’il a été conservé.
- Limites par espace : 250 chapitres et 12 Mo après encodage, brouillon compris. Par chapitre : 8 pièces, 12 références. JPEG, PNG, WebP ou PDF de 3 Mo maximum ; vidéo MP4 ou WebM de 6 Mo maximum. La lecture vidéo dépend des codecs du navigateur. Pas de vérification des droits, antivirus, OCR ou reconnaissance de personnes.

## Périmètre de confiance

`aime_monde` contient uniquement les trois publications de référence (`sax`, `association`, `parcours`). Les routes de lecture du portail et les catalogues autonomes représentent ces mêmes contenus. Le build du ZIP fonctionne sans service. Aucun compte, consentement, statut de présidence ou autorisation de publication n’est déduit d’un nom, de l’éditeur de la capsule ou d’un import.

Le stockage local n’isole pas les utilisateurs d’un même profil de navigateur. Pas de synchronisation automatique, de réception par la présidence, d’appel à un modèle distant ni de publication publique de la mémoire. L’adaptateur de copie chiffrée du portail optionnel est hors du build autonome. Il nécessite un titulaire vérifié côté serveur, une ligne de version `aime_vivant_copies` isolée par titulaire et espace, et un conteneur privé `aime-parcours-prive`. Ne pas l’activer avant vérification des droits, de l’effacement, des quotas et de la reprise d’incident sur l’infrastructure cible. Le contrat Point zéro reste indépendant et fermé.
