// AIME® — extrait PDF, 26 pages, SHA-256 572d62716f2110f39de7ec0d2350ebebfa9b15903cf541da29a4c91c59a1b2b9
  export function buildChapters(A,S) {
    const chain = S.config.chain;
    const activeSkills = chain.map(A.skill).filter(Boolean);
    const combos = A.activeCombos();
    const lvl = S.config.level;
    const skillText = sk => {
      if (lvl === 'decouvrir') return sk.simple;
      if (lvl === 'comprendre') return sk.daily;
      if (lvl === 'explorer') return sk.explore;
      if (lvl === 'approfondir') return sk.deep;
      return `${sk.deep} · Géométrie hypothétique : maillon 8,2 × 20,8 mm.`;
    };
    const chapters = [
      {
        id: 'hero', cls: 'H', view: 'capsule', asm: 'assembled', cam: 'front',
        eyebrow: 'AIME® · Architecture Intelligente de la Mémoire Ensemble',
        h1: true,
        title: activeSkills.length ? 'Votre intelligence, composée.' : 'L’intelligence et vous.',
        lead: activeSkills.length
          ? `${activeSkills.length} compétence(s) active(s) dans votre capsule : ${activeSkills.map(s => s.name).join(', ')}.`
          : (lvl === 'decouvrir' ? 'Un objet simple. Une intelligence lisible. Votre mémoire vous appartient.' : 'Composez votre intelligence. Partagez vos compétences. Gardez votre mémoire.'),
        footer: `<div class="sig">AI + ME</div><div class="sub-hint">Faites défiler pour explorer · Glissez pour pivoter</div>`
      },
      {
        id: 'rosette', cls: 'L', view: 'capsule', asm: 'assembled', cam: 'macro-rosette',
        eyebrow: 'CIRCLE + · Composer et activer',
        title: 'Un geste. Tout commence.',
        lead: lvl === 'decouvrir'
          ? 'Le cœur lumineux relie votre intelligence et votre mémoire. Appuyez sur + pour composer.'
          : 'Cristal saphir synthétique, rosace tissée de 40 arcs lumineux et commande tactile centrale. Chaque rotation accompagne vos choix.'
      },
      {
        id: 'ai', cls: 'L', view: 'capsule', asm: 'separated', cam: 'macro-ai',
        eyebrow: 'AI · Comprendre',
        title: 'Une intelligence lisible.',
        lead: lvl === 'decouvrir'
          ? 'Le module AI aide à comprendre vos besoins et à proposer des pistes claires.'
          : 'Un boîtier en titane brossé dédié à la compréhension, la recherche et la proposition. Jamais opaque, toujours guidé par vous.'
      },
      {
        id: 'skills', cls: 'T', view: 'capsule', asm: 'separated', cam: 'front', useSkillsPreview: true,
        eyebrow: 'SKILL · Ajouter une compétence',
        title: activeSkills.length ? activeSkills[0].title : 'Chaque talent devient un maillon.',
        lead: activeSkills.length
          ? skillText(activeSkills[0])
          : 'Ajoutez une compétence directement ici : le maillon s’approche, s’aligne et s’emboîte entre AI et CIRCLE +, et le récit se transforme.',
        extra: `<div class="skill-pills">${A.SKILLS.map(s => {
          const on = chain.includes(s.id);
          return `<button class="skill-pill ${on ? 'on' : ''}" style="--c:${s.color}" data-story-skill="${s.id}"><i style="background:${s.color}"></i>${s.name}${on ? ' ✓' : ' +'}</button>`;
        }).join('')}</div>`
      },
      {
        id: 'chains', cls: 'L', view: 'radial', asm: 'assembled', cam: 'radial', useSkillsPreview: true,
        eyebrow: 'CHAIN & Formules · Travailler ensemble',
        title: combos.length ? combos[0].title : 'De la capsule au moteur radial.',
        lead: combos.length
          ? combos[0].text
          : 'Les modules se détachent et deviennent des instruments reliés. Le cadran à 144 graduations rythme les étapes pendant que la validation humaine reste centrale.',
        extra: combos.length
          ? `<div class="combo-card"><span class="tag live">Combinaison active · ${combos[0].ids.map(i => A.skill(i).name).join(' + ')}</span><b>${combos[0].title}</b><span>${combos[0].text}</span></div>`
          : `<div class="combo-card"><span class="tag">Illustration pédagogique</span><b>12 instruments · 144 graduations</b><span>Cliquez sur « Studio » pour explorer chaque instrument radial et composer vos propres combinaisons.</span></div>`
      },
      {
        id: 'me', cls: 'L', view: 'capsule', asm: 'separated', cam: 'macro-me',
        eyebrow: 'ME · Conserver votre mémoire',
        title: 'Votre mémoire. Vos choix.',
        lead: lvl === 'decouvrir'
          ? 'Projets, documents et souvenirs restent dans ME. Ils vous appartiennent.'
          : 'Une compétence se partage, votre mémoire ne part jamais avec elle. Toutes vos préférences de cette démonstration restent stockées localement dans votre navigateur.'
      },
      {
        id: 'exploded', cls: 'L', view: 'capsule', asm: 'exploded', cam: 'exploded',
        eyebrow: 'Dessin technique · Vue éclatée',
        title: 'La précision rendue visible.',
        lead: 'Titane, cristal, rosace tissée, commande centrale, bobine NFC, carte électronique, aimants et pince arrière. Chaque couche a un rôle clair.',
        extra: `<div class="cta-row"><button class="cta ghost" data-mode="eng">Ouvrir l’Ingénierie</button></div><div style="margin-top:10px"><span class="tag">Concept de recherche industrielle · Hypothèses de conception</span></div>`
      },
      {
        id: 'bracelet', cls: 'T', view: 'bracelet', asm: 'assembled', cam: 'bracelet', useSkillsPreview: true,
        eyebrow: 'Bracelet à compétences',
        title: 'Du col au poignet.',
        lead: 'Les maillons SKILL s’organisent en anneau autour du poignet sans changer d’identité. Retirez un maillon, votre mémoire reste intacte.'
      },
      {
        id: 'finale', cls: 'H', view: 'capsule', asm: 'assembled', cam: 'front',
        eyebrow: 'La vie. Ensemble.',
        title: 'Composez votre intelligence.',
        lead: 'Une seule landing, une seule architecture, une infinité de récits.',
        footer: `<div class="sig">AI + ME</div><div class="cta-row" style="justify-content:center"><button class="cta" data-mode="studio">Ouvrir le Studio</button><button class="cta ghost" id="story-fiche">Mode d’emploi</button></div>`
      }
    ];
    return chapters;
  }

// Édition Mariage. L’extrait industriel ci-dessus reste intact dans l’archive.
// Une porte d’entrée par chapitre. Les variantes partagent la même place dans le récit.
export const exampleGroups = [
  {name:'Faire équipe',parts:[
    {id:'rencontre',title:'La rencontre',lead:'Reliez Matt Mez Sax au + du mariage. Essayez le vin d’honneur, la soirée ou les deux.'},
    {id:'prestataires',title:'Les prestataires',lead:'Choisissez une intervention. Le + répartit les informations autorisées.'},
  ]},
  {name:'Créer et annoncer',parts:[
    {id:'talents',title:'Les talents cachés',lead:'Et si votre saxophoniste savait aussi filmer ? Choisissez un besoin.'},
    {id:'faire-part',title:'Le faire-part',lead:'Changez la date ou le lieu. L’invitation se met à jour.'},
    {id:'mini-site',title:'Le mini-site',lead:'Choisissez les informations que vos invités pourront voir.'},
  ]},
  {name:'Financer',parts:[
    {id:'budget',title:'Le budget',lead:'Comparez les formules sans toucher aux engagements signés.'},
    {id:'cagnotte',title:'La cagnotte',lead:'Quelle part de la prestation pourrait-elle financer ?'},
  ]},
  {name:'Anticiper',parts:[
    {id:'pluie',title:'Le plan B',lead:'Quelques gouttes avant la cérémonie ? Comparez les lieux et les trajets.'},
    {id:'meteo',title:'La météo',lead:'Faites monter le risque de pluie. Quand passer à l’intérieur ?'},
  ]},
  {name:'Recevoir',parts:[
    {id:'invites',title:'Les invités',lead:'Les dernières réponses arrivent. Combien de repas et de tables faut-il préparer ?'},
    {id:'invitations',title:'Les invitations',lead:'Une réponse suffit pour ajuster les repas, les tables et le budget.'},
    {id:'tables',title:'Le plan de table',lead:'Testez une place de plus, puis choisissez une autre table.'},
  ]},
  {name:'Donner le rythme',parts:[
    {id:'harmonie',title:'L’harmonie',lead:'Accordez le service du traiteur, l’entrée du saxophoniste et la musique du DJ.'},
    {id:'discours',title:'Les discours',lead:'Ajoutez un créneau au programme. Les mots restent privés.'},
    {id:'musique',title:'La musique',lead:'Choisissez un moment et ajustez son ambiance.'},
  ]},
  {name:'Assurer le suivi',parts:[
    {id:'engagements',title:'Les engagements',lead:'Retrouvez le contrat, les acomptes et la prochaine échéance.'},
    {id:'souvenirs',title:'Les souvenirs',lead:'Après le mariage, chaque contribution entre dans l’album sur autorisation.'},
    {id:'remerciements',title:'Les remerciements',lead:'Un mot pour chaque invité présent. Rien n’est envoyé.'},
  ]},
];
export const weddingExamples=exampleGroups.flatMap(group=>group.parts);
export function weddingChapters(config, activeSkills, active) {
  const music = active && config.chain.includes('music');
  const names = new Intl.ListFormat('fr').format(activeSkills.map(s=>s.name));
  const tools = active ? music
    ? 'Choisissez un morceau pour la cérémonie ou pour le bal. Retrouvez chaque titre dans Musique.'
    : 'La liste des invités, le plan des tables, le calendrier… Choisissez un outil sur le cadran.'
    : 'Ajoutez Mariage dans Ma capsule pour retrouver les douze outils de vos préparatifs.';
  return [
    { id:'hero', eyebrow:'Architecture Intelligente de la Mémoire Ensemble', title:'Une seule capsule.',
      lead:'Une infinité de connexions.' },
    { id:'ai', eyebrow:'AI · Talents et prestations', title:'Tout commence par votre histoire.',
      lead:'Un seul profil pour tous vos projets. Pour votre mariage, AI retrouve les talents qui répondent à vos envies.' },
    { id:'skills', eyebrow:'Votre capsule', title:'Les bons outils, au bon moment.', lead:tools, selection:names },
    { id:'liens', eyebrow:'Exemple · La réception', title:'Tout est lié.',
      lead:'De 80 à 100 invités, combien de repas et de tables faut-il prévoir ? Faites varier le nombre de convives.' },
    { id:'essais', eyebrow:'Exemple · L’imprévu', title:'Anticipez plutôt que subir.',
      lead:'La cérémonie prend du retard ? Voyez ce que cela change pour le cocktail, sans toucher à vos horaires.' },
    { id:'jour', eyebrow:'Jour J · 24 heures', title:'Le jour J, profitez.',
      lead:'Faites défiler le temps. Touchez un moment ou masquez une couronne pour suivre les interventions et les changements.' },
    ...exampleGroups.map(group=>({...group.parts[0],eyebrow:'Camille & Gabriel · Simulation',selection:''})),
    { id:'me', eyebrow:'ME · Votre mémoire', title:'Les souvenirs restent.',
      lead:config.chain.includes('create')?'Gardez dans ME vos idées, vos textes et vos documents. Une note peut vous rappeler où retrouver les photos.':'ME rassemble vos informations, vos documents et vos souvenirs. Vous choisissez ce que vous partagez.' }
  ];
}
