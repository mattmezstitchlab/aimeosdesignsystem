// AIME® — extrait PDF, 26 pages, SHA-256 572d62716f2110f39de7ec0d2350ebebfa9b15903cf541da29a4c91c59a1b2b9
  const SKILLS = [
    {
      id: 'music', name: 'Musique', color: '#72bdf5', icon: 'music',
      title: 'Chaque instant mérite sa musique.',
      simple: 'Organisez vos ambiances, playlists et références sonores sans perdre vos souvenirs.',
      daily: 'Une soirée, un trajet, un mariage : retrouvez la bonne atmosphère en un geste.',
      explore: 'La compétence Musique structure vos références et coopère avec Créativité et Mariage.',
      deep: 'ID: music · Permissions: lire:projets · Instrument radial: Spectre.',
      examples: ['Ambiance de dîner', 'Playlist de cérémonie', 'Carnet d’inspirations sonores'],
      capabilities: ['Organiser des références musicales', 'Structurer des ambiances par moment'],
      instrument: 'Spectre',
      combos: ['wedding', 'create'],
      svg: 'M6 9v6M9 6v12M12 3v18M15 7v10M18 10v4'
    },
    {
      id: 'create', name: 'Créativité', color: '#afa8f8', icon: 'spark',
      title: 'Donnez vie à vos idées.',
      simple: 'Rassemblez vos inspirations, croquis et brouillons au même endroit.',
      daily: 'Passez d’une intuition rapide à un projet structuré que vous pouvez partager.',
      explore: 'Créativité se combine avec Musique pour transformer une inspiration en création concrète.',
      deep: 'ID: create · Permissions: lire:projets, écrire:brouillons · Instrument radial: Constellation.',
      examples: ['Carnet d’idées', 'Planche d’ambiances', 'Scénario visuel'],
      capabilities: ['Structurer des idées', 'Organiser vos brouillons'],
      instrument: 'Constellation',
      combos: ['music', 'lang'],
      svg: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z'
    },
    {
      id: 'organize', name: 'Organisation', color: '#7fe0dd', icon: 'grid',
      title: 'Faites de la place à l’essentiel.',
      simple: 'Clarifiez vos tâches, vos dates et vos priorités en toute sérénité.',
      daily: 'Tout est rangé au bon endroit pour que toute la famille sache ce qui compte aujourd’hui.',
      explore: 'Organisation sert de socle à Mariage et relie chaque étape dans le cadran 144 graduations.',
      deep: 'ID: organize · Permissions: lire:projets, écrire:planning · Instrument radial: Cadran.',
      examples: ['Planning de la semaine', 'Checklist de départ', 'Coordination d’un événement'],
      capabilities: ['Structurer tâches et échéances', 'Maintenir un ordre clair dans la Chain'],
      instrument: 'Cadran',
      combos: ['wedding', 'learn'],
      svg: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'
    },
    {
      id: 'wedding', name: 'Mariage', color: '#e0a0dc', icon: 'rings',
      title: 'Imaginez le plus beau jour de votre vie.',
      simple: 'Visualisez invités, budget et organisation autour d’un même cœur clair et apaisant.',
      daily: 'Exemple public : 145 € par personne confirmée, toujours relu et validé par vous.',
      explore: 'Mariage déploie les 12 instruments radiaux et s’appuie sur Organisation pour garder le cap.',
      deep: 'ID: wedding · Dépendance: organize · Validation humaine requise · 12 instruments radiaux (mode démo).',
      examples: ['100 invités confirmés × 145 €', 'Plan de table lisible', 'Validation humaine finale'],
      capabilities: ['Regrouper les instruments Wedding', 'Simuler un budget repas localement (145 €/pers.)'],
      instrument: 'Radial Wedding',
      sensitive: true,
      combos: ['organize', 'music'],
      svg: 'M9 17a5 5 0 1 1 .1 0M15 17a5 5 0 1 1 .1 0'
    },
    {
      id: 'lang', name: 'Langues', color: '#72bdf5', icon: 'globe',
      title: 'Le monde devient plus proche.',
      simple: 'Gardez vos expressions, notes de voyage et documents multilingues à portée de main.',
      daily: 'Utile en voyage, en famille ou pour échanger avec des amis à l’autre bout du monde.',
      explore: 'Langues coopère naturellement avec Apprentissage pour progresser à votre rythme.',
      deep: 'ID: lang · Permissions: lire:documents · Instrument radial: Globe.',
      examples: ['Vocabulaire de voyage', 'Messages bilingues', 'Mémoire de lectures'],
      capabilities: ['Accompagner des contenus multilingues'],
      instrument: 'Globe',
      combos: ['learn', 'create'],
      svg: 'M12 3a9 9 0 1 0 .1 0M3 12h18M12 3c-6 5-6 13 0 18c6-5 6-13 0-18'
    },
    {
      id: 'learn', name: 'Apprentissage', color: '#7fe0dd', icon: 'book',
      title: 'Grandissez à votre rythme.',
      simple: 'Suivez vos découvertes et progrès étape par étape, sans pression.',
      daily: 'Un jeune adulte révise, un parent explore, un senior partage sa mémoire : le même objet s’adapte.',
      explore: 'Apprentissage s’associe à Langues ou Organisation pour ancrer vos habitudes durables.',
      deep: 'ID: learn · Permissions: lire:projets, écrire:progression · Instrument radial: Jalons.',
      examples: ['Parcours progressif', 'Fiches de synthèse', 'Suivi de lectures'],
      capabilities: ['Suivre un parcours d’apprentissage'],
      instrument: 'Jalons',
      combos: ['lang', 'organize'],
      svg: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1c3-2 6-2 9-1V5c-3-1-6-1-9 1v14'
    }
  ];
  const COMBOS = [
    { ids: ['wedding', 'organize'], title: 'Profitez de votre mariage. Organisez le reste.', text: 'Organisation structure les étapes pendant que Mariage rassemble les 12 instruments radiaux. Vous validez chaque décision importante.' },
    { ids: ['wedding', 'music'], title: 'Donnez une musique à chaque souvenir.', text: 'Associez chaque moment de la journée à son ambiance sonore, sans jamais mélanger vos fichiers personnels.' },
    { ids: ['music', 'create'], title: 'Transformez vos inspirations en créations.', text: 'Vos écoutes nourrissent vos brouillons et idées dans une Chain fluide entre AI et ME.' },
    { ids: ['lang', 'learn'], title: 'Découvrez le monde à votre rythme.', text: 'Combinez notes multilingues et suivi de progression pour apprendre en douceur, génération après génération.' },
    { ids: ['organize', 'learn'], title: 'Faites grandir vos projets dans la durée.', text: 'Des échéances claires et des jalons simples pour avancer sereinement.' },
    { ids: ['create', 'lang'], title: 'Partagez vos idées au-delà des frontières.', text: 'Structurez une création dans une langue et préparez-la pour vos proches partout dans le monde.' }
  ];
  const WEDDING_INSTRUMENTS = [
    { id: 'inst-invites', name: 'Invités', role: 'Centralise les présences confirmées sans jamais envoyer d’invitation sans votre accord.' },
    { id: 'inst-table', name: 'Plan de table', role: 'Aide à visualiser la répartition des places autour de chaque table.' },
    { id: 'inst-budget', name: 'Budget', role: 'Suit l’estimation globale (ex. public : 145 € × personnes confirmées).' },
    { id: 'inst-org', name: 'Organisation', role: 'Relie chaque priorité à la compétence Organisation.' },
    { id: 'inst-plan', name: 'Planning', role: 'Place les temps forts sur les 144 graduations du cadran Jour J.' },
    { id: 'inst-lieu', name: 'Lieu', role: 'Rassemble les informations pratiques du lieu dans votre mémoire ME.' },
    { id: 'inst-traiteur', name: 'Traiteur', role: 'Relie le nombre de confirmés aux choix de repas.' },
    { id: 'inst-prest', name: 'Prestataires', role: 'Conserve vos contacts et notes de rendez-vous en local.' },
    { id: 'inst-cerem', name: 'Cérémonie', role: 'Cadence les prises de parole et moments musicaux.' },
    { id: 'inst-comm', name: 'Communication', role: 'Prépare vos messages ; envoi réel toujours soumis à validation humaine.' },
    { id: 'inst-docs', name: 'Documents', role: 'Garde devis et contrats rangés dans le module ME.' },
    { id: 'inst-valid', name: 'Validation humaine', role: 'Garde-fou essentiel : la machine propose, vous décidez.' }
  ];
  const FINISHES = {
    titanium: { name: 'Titane naturel', color: '#9b9388', secondary: '#555049', roughness: 0.28, metalness: 0.92 },
    graphite: { name: 'Noir graphite', color: '#474a52', secondary: '#25272d', roughness: 0.34, metalness: 0.88 },
    champagne: { name: 'Champagne', color: '#c8ad82', secondary: '#7a684b', roughness: 0.24, metalness: 0.94 },
    pearl: { name: 'Argent nacré', color: '#d4dae2', secondary: '#868d98', roughness: 0.22, metalness: 0.9 }
  };
  const CONCEPTS = ['Genesis', 'Jumeau numérique', 'Convergence', 'Autopilot', 'Synapse'];
  const LEVELS = {
    decouvrir: 'Découvrir',
    comprendre: 'Comprendre',
    explorer: 'Explorer',
    approfondir: 'Approfondir',
    ingenierie: 'En détail'
  };
  const DEF_CONFIG = () => ({
    chain: [],
    finish: 'titanium',
    rosette: true,
    formula: 'review',
    level: 'decouvrir'
  });
  const DEF_PARAMS = () => ({
    dia: 33.0, aper: 22.4, th: 5.6, h: 25.6, len: 111.6, tol: 0.2, mag: 3.0
  });

  const ranges = [
        ['dia', 'Diamètre cœur', 31, 36, 0.5],
        ['aper', 'Ouverture int.', 20, 24, 0.2],
        ['th', 'Épaisseur', 5, 8, 0.2],
        ['h', 'Hauteur modules', 24, 28, 0.2],
        ['len', 'Longueur capsule', 96, 122, 0.5],
        ['tol', 'Jeu assemblage', 0.05, 0.6, 0.05],
        ['mag', 'Ø aimants', 2, 4, 0.5]
      ];

export { SKILLS, COMBOS, WEDDING_INSTRUMENTS, FINISHES, CONCEPTS, LEVELS, DEF_CONFIG, DEF_PARAMS, ranges };
