"""Tests de parcours avec actions et assertions. Depuis la racine : python tests/parcours.py dist."""
from navigateur import context,errors,dest,shot,url,sync_playwright
from playwright.sync_api import expect
import re,json,sys

def button(pg,text):return pg.get_by_role('button',name=text,exact=True).first

def press(pg,text):button(pg,text).click()

def field(pg,name,value):pg.locator(f'[name={name}]').first.fill(str(value))

def shown(pg,text):pg.get_by_text(text,exact=False).last.wait_for()

def panel(pg,path):
 url(pg,'application/'+path,'.drawer-scroll h2')
 pg.wait_for_function('p=>location.hash==="#/application/"+p',arg=path)
 pg.wait_for_timeout(170)

def storage(pg):
 return pg.evaluate('''async()=>{const db=await new Promise(ok=>{const db=indexedDB.open("aime-living-v1");db.onsuccess=()=>ok(db.result)});const r=db.transaction('projets').objectStore('projets').get(JSON.parse(sessionStorage.getItem('aime.living.projet')||localStorage.getItem('aime.living.projet')));return new Promise(ok=>r.onsuccess=()=>{ok(r.result);db.close()})}''')

def confirm_save(pg,action):
 prev=storage(pg)['revision'];action();pg.wait_for_function('''rev=>new Promise(ok=>{const db=indexedDB.open('aime-living-v1');db.onsuccess=()=>{const r=db.result.transaction('projets').objectStore('projets').get(JSON.parse(sessionStorage.getItem('aime.living.projet')||localStorage.getItem('aime.living.projet')));r.onsuccess=()=>{ok(r.result.revision!==rev);db.result.close()}}})''',arg=prev);pg.wait_for_timeout(110)

def activate(pg):
 url(pg,'studio','.studio');pg.locator('.stage .hit.ai').click();expect(button(pg,'Retirer Mariage')).to_be_visible();expect(button(pg,'Retirer Organisation')).to_be_visible();press(pg,'Ajouter Musique');press(pg,'Monter Musique');assert pg.evaluate("JSON.parse(localStorage.getItem('aime.living.config')).chain.join()")=='organize,music,wedding'

def settings(pg,label):
 press(pg,'Réglages');pg.locator('dialog[open]').get_by_role('button',name=label,exact=True).click()

def display(pg,label):
 press(pg,'Réglages');dialog=pg.locator('dialog[open]')
 dialog.get_by_role('switch' if label=='Détail' else 'button',name=label).click();press(pg,'Fermer')

def slider(pg,label,value):
 element=pg.get_by_role('slider',name=label,exact=True);element.focus();element.press('Home')
 step=int(element.get_attribute('step') or '1');start=int(element.get_attribute('min') or '0');assert (value-start)%step==0
 for i in range((value-start)//step):element.press('ArrowRight')
 expect(element).to_have_value(str(value))

def story(b):
 pg=context(b,1366,768,False,False);url(pg,el='.hero .circle-view canvas');pg.wait_for_timeout(1150)
 assert pg.locator('.story-copy').bounding_box()['y']>60
 assert 'canvas' in pg.locator('.circle-view').inner_html();bg=pg.locator('.filaments').screenshot();pg.wait_for_timeout(330);assert bg!=pg.locator('.filaments').screenshot()
 assert pg.locator('nav a').all_text_contents()==['Découvrir','Studio','Mon espace']
 expect(pg.locator('.thread-line[data-to="circle"]')).to_have_count(4)
 press(pg,'Découvrir AIME');shown(pg,'Tout commence par votre histoire.');pg.wait_for_timeout(1550);press(pg,'CIRCLE + · Connexions et organisation');shown(pg,'Organisation du mariage');pg.get_by_role('link',name='Découvrir',exact=True).click();pg.wait_for_selector('.story-copy');pg.locator('body').click(position={'x':12,'y':130});pg.keyboard.press('ArrowRight');shown(pg,'Tout commence par votre histoire.');pg.keyboard.press('Home');shown(pg,'Une seule capsule.');pg.wait_for_timeout(200);pg.mouse.wheel(0,520);shown(pg,'Tout commence par votre histoire.')
 for n in range(3,15):
  press(pg,'Chapitre suivant');expect(pg.locator('.counter strong')).to_have_text(str(n).zfill(2));pg.wait_for_timeout(100)
  if n==4:
   pg.locator('.story-example input').wait_for();shown(pg,'100 invités');pg.wait_for_function('document.querySelector(".story-example input").value==="100"');pg.wait_for_timeout(130)
   assert '14 500' in pg.locator('.explain-steps').inner_text();slider(pg,'Invités dans l’exemple',80);assert '11 600' in pg.locator('.explain-steps').inner_text();shown(pg,'10 tables');slider(pg,'Invités dans l’exemple',100);shown(pg,'13 tables')
  if n==5:
   before=pg.locator('.explain-steps').inner_text();slider(pg,'Retard de la cérémonie',60);assert before!=pg.locator('.explain-steps').inner_text()
  if n==6:
   pg.wait_for_selector('.timepiece');assert pg.locator('.timepiece [data-graduation]').count()==144
   expect(pg.locator('.metal-bed canvas')).to_be_visible();expect(pg.locator('.wheel-core canvas')).to_be_visible()
  if n==7:press(pg,'Les deux');shown(pg,'Dépassement de 480')
  if n in [3,4,6,7]:shot(pg,'chapitre-'+str(n),730)
  copy=pg.locator('.story-copy').bounding_box();product=pg.locator('.product-floor').bounding_box()
  assert copy['y']+copy['height']<=product['y']+14 or copy['x']+copy['width']<=product['x']
 press(pg,'Retour au début');press(pg,'Chapitres');pg.locator('.chapter-list button').nth(1).click();shown(pg,'Tout commence par votre histoire.');press(pg,'Plein écran');expect(pg.locator('.site-head')).not_to_be_visible();pg.keyboard.press('Escape');expect(pg.locator('.site-head')).to_be_visible();pg.context.close();print('14 chapitres, animations, touches, défilement, plein écran, cadran 3D et calculs de 80 à 100 invités OK')

def industrial(b):
 pg=context(b,1440,900,False,True);activate(pg);settings(pg,'Apparence');press(pg,'Champagne');pg.get_by_role('switch',name='Rosace lumineuse').click();press(pg,'Séparé');expect(pg.locator('.capsule.separate')).to_be_visible();press(pg,'Éclaté');pg.wait_for_selector('.solo[data-ready=true]');saved=set()
 for n in ['Profil','Face','3/4','Dessus','Dos']:
  press(pg,n);pg.wait_for_timeout(190);saved.add(pg.locator('.circle-view').screenshot())
 assert len(saved)==5
 press(pg,'Assemblé');press(pg,'2D');pg.get_by_role('link',name='Mon espace').click();pg.wait_for_selector('.light-wheel');display(pg,'3D');pg.wait_for_selector('.metal-bed canvas');pg.wait_for_selector('.wheel-core canvas');assert pg.locator('.dial-tool').count()==12
 pg.locator('[data-tool=invites]').click();shown(pg,'Aperçu');assert pg.locator('.link-arc').count()>0;assert pg.locator('.wheel-core').count()==1
 url(pg,'ingenierie','.studio');press(pg,'Bracelet');shown(pg,'Seul le cœur');press(pg,'Cercle');pg.wait_for_selector('input[type=range]');assert pg.locator('input[type=range]').count()==7
 pg.locator('input[type=range]').first.focus();pg.keyboard.press('ArrowRight');pg.get_by_role('switch',name='Rayons X').click();pg.get_by_role('switch',name='Rayons X').click();press(pg,'Rétablir les cotes');press(pg,'Profil');shot(pg,'ingenierie',550)
 settings(pg,'Exports et sauvegardes');pg.wait_for_selector('.rail-body');
 for n in ['Configuration JSON','Cœur partiel · GLB','Anneau · STL']:
  with pg.expect_download(timeout=9000) as out:press(pg,n)
  data=out.value.path().read_bytes();assert len(data)>165
  if n.endswith('GLB'):assert data[:4]==b'glTF'
  elif n.endswith('STL'):assert b'solid' in data[:25]
  else:assert json.loads(data)['config']['finish']=='champagne'
 pg.context.close();print('Finitions, composition, états du dessin et du cœur, 5 caméras, cotes, GLB/STL/JSON OK')

def workshop(b):
 pg=context(b,1400,900,True,True);activate(pg);url(pg,'recit/3','.attached-skills');shown(pg,'Choisissez un morceau');assert pg.locator('.attached-skills button').all_text_contents()==['Organisation','Musique','Mariage']
 url(pg,'application','.wheel');assert pg.locator('.dial-tool').count()==12;assert pg.locator('.wheel [data-crown-tick]').count()==144
 assert pg.locator('.dial-tool .key-label').all_text_contents()==['Calendrier','Invités','Tables','Budget','Cagnotte','Prestataires','Contrats','Logistique','Musique','Messages','Souvenirs','Sécurité']
 pg.locator('.dial-tool').first.focus();pg.keyboard.press('ArrowLeft');assert pg.evaluate('document.activeElement.dataset.tool')=='securite'
 for i,ag in enumerate(['planning','invites','placement','budget','cagnotte','prestataires','contrats','logistique','musique','communication','souvenirs','securite']):
  target=pg.locator('.dial-tool').nth(i);target.focus();pg.keyboard.press('Enter');pg.wait_for_url('**/#/application/'+ag);pg.locator('.tool-tabs').wait_for();assert target.get_attribute('aria-label')==pg.locator('.drawer-scroll h2').inner_text()
  if i==0:expect(pg.locator('.open-shared-day')).to_be_enabled()
  if i==2:shot(pg,'placement',150)
  for tab in ['À faire','Historique','Aperçu']:
   press(pg,tab);expect(button(pg,tab)).to_have_attribute('aria-pressed','true')
  press(pg,'Fermer le panneau');pg.wait_for_selector('.inspector',state='detached')
 press(pg,'Jour J');pg.wait_for_selector('.moment');assert pg.locator('.wheel [data-graduation]').count()==144;pg.locator('.moment').first.focus();pg.keyboard.press('Enter');assert pg.locator('.moment').first.get_attribute('aria-pressed')=='true';press(pg,'Voir dans le calendrier');pg.locator('.open-shared-day').wait_for()
 display(pg,'Détail');counts=pg.locator('.dial-tool .key-number').all_inner_texts();assert counts and all(int(n)>0 for n in counts);display(pg,'Détail');expect(pg.locator('.dial-tool .key-number')).to_have_count(0);pg.locator('.hit.plus').click();press(pg,'Mes outils');shown(pg,'Mes outils');press(pg,'Ensemble');pg.wait_for_selector('.inspector',state='detached');print('Douze outils accessibles au clavier, 36 onglets, compteurs non nuls et Jour J 144 OK',flush=True)
 for label in ['Ajouter un moment','Ajouter un invité']:
  pg.locator('.hit.plus').click();press(pg,label);expect(pg.locator('.tool-overview input[name=name]')).to_be_focused()
 field(pg,'name','Louise Test');pg.locator('[name=rsvp]').select_option('confirmed');confirm_save(pg,lambda:press(pg,'Ajouter l’invité'));shown(pg,'Louise Test');first=storage(pg);assert first['snapshot']['wedding']['guests'][0]['rsvp']=='confirmed'
 panel(pg,'budget');field(pg,'unit',145);confirm_save(pg,lambda:press(pg,'Valider et recalculer'));w=storage(pg)['snapshot']['wedding'];assert next(x for x in w['budget'] if x.get('perGuestUnit'))['actual']==145
 field(pg,'name','Tissus');field(pg,'vendor','Soieries test');field(pg,'sum','226');confirm_save(pg,lambda:press(pg,'Inscrire au budget'));assert storage(pg)['snapshot']['wedding']['budget'][0]['actual']==226
 panel(pg,'placement');confirm_save(pg,lambda:pg.locator('select[aria-label="Place de Louise Test"]').select_option(index=1));assert storage(pg)['snapshot']['wedding']['guests'][0]['tableId']
 panel(pg,'cagnotte');field(pg,'name','A');field(pg,'sum',45);field(pg,'purpose','Fleurs');confirm_save(pg,lambda:press(pg,'Enregistrer la promesse'));confirm_save(pg,lambda:press(pg,'Reçu'));assert storage(pg)['snapshot']['wedding']['contributions'][0]['status']=='confirmed'
 panel(pg,'contrats');field(pg,'name','Contrat privé');field(pg,'vendor','Soieries test');field(pg,'due','2027-07-01');field(pg,'sum',226);confirm_save(pg,lambda:press(pg,'Référencer le contrat'));confirm_save(pg,lambda:press(pg,'Déjà signé'));assert storage(pg)['snapshot']['wedding']['contracts'][0]['status']=='signed'
 panel(pg,'budget');field(pg,'cap',120);press(pg,'Valider et recalculer');shown(pg,'Plafond inférieur');assert storage(pg)['snapshot']['wedding']['profile']['budgetCap']>120
 for path,fields,btn,key in [('planning',dict(name='Essai horaire',at='08:00',duration='30',zone='Cour'),'Ajouter au calendrier','timeline'),('prestataires',dict(name='Atelier test',specialty='Photo',sum=200),'Ajouter un prestataire','vendors'),('logistique',{'name':'Navette','from':'A','to':'B','at':'10:15'},'Ajouter le trajet','logistics'),('musique',dict(name='Titre test',artist='Groupe',moment='Repas',at='20:00',duration=3,energy=2),'Ajouter à la sélection','music'),('souvenirs',dict(name='Une note',author='Camille'),'Garder le souvenir','memories'),('communication',dict(to='Louise',name='Relire',body='À demain'),'Créer le brouillon','messages')]:
  panel(pg,path);size=len(storage(pg)['snapshot']['wedding'][key]);
  for k,v in fields.items():field(pg,k,v)
  confirm_save(pg,lambda:press(pg,btn));assert len(storage(pg)['snapshot']['wedding'][key])==size+1
 confirm_save(pg,lambda:press(pg,'Relire'));panel(pg,'decisions');confirm_save(pg,lambda:press(pg,'Approuver'));assert storage(pg)['snapshot']['validations'][0]['status']=='approved'
 panel(pg,'securite');press(pg,'Gérer les autorisations');pg.wait_for_selector('.drawer-scroll [role=switch]');confirm_save(pg,lambda:pg.get_by_role('switch',name='Budget',exact=True).click());panel(pg,'budget');assert button(pg,'Valider et recalculer').is_disabled()
 panel(pg,'invites');pg.locator('[aria-label="Réponse de Louise Test"]').select_option('declined');shown(pg,'Écriture verrouillée');assert storage(pg)['snapshot']['wedding']['guests'][0]['rsvp']=='confirmed'
 panel(pg,'autorisations');confirm_save(pg,lambda:pg.get_by_role('switch',name='Budget',exact=True).click());panel(pg,'documents');field(pg,'title','Note bleue');field(pg,'body','Pétales');confirm_save(pg,lambda:press(pg,'Conserver dans ME'))
 pg.locator('.hit.ai').click();search=pg.get_by_role('textbox',name='Votre intention');search.fill('Pétales');press(pg,'Rechercher et proposer');shown(pg,'Note bleue');search.fill('budget');press(pg,'Rechercher et proposer');pg.locator('.drawer-scroll .proposal').first.wait_for();pg.locator('.hit.me').click();shown(pg,'Mémoire et journal');press(pg,'Mémoire et journal');shown(pg,'Journal du projet');panel(pg,'invites');press(pg,'Historique');shown(pg,'Invité ajouté');print('Modifications, calculs, contrat signé, décisions, blocage croisé, notes, AI et journal OK',flush=True)
 panel(pg,'sauvegarde');press(pg,'Exporter .aime');shown(pg,'au moins huit caractères');pw='phrase-locale-de-test';pg.locator('[type=password]').fill(pw)
 with pg.expect_download() as d:press(pg,'Exporter .aime')
 data=d.value.path().read_bytes();assert b'Louise' not in data and json.loads(data)['kind']=='aime-archive';pg.locator('[type=password]').fill(pw);pg.locator('input[type=file]').set_input_files({'name':'memoire.aime','mimeType':'application/octet-stream','buffer':data});pg.wait_for_url('**/#/application/projets');copied=storage(pg);assert copied['id']!=first['id'] and copied['docs'][0]['title']=='Note bleue'
 field(pg,'name','Test indépendant');press(pg,'Nouveau projet vierge');pg.wait_for_url('**/#/application/me');assert not storage(pg)['docs']
 panel(pg,'projets');pg.locator('.entry button.link').filter(has_text='copie').first.click();pg.wait_for_url('**/#/application');assert storage(pg)['docs'][0]['title']=='Note bleue'
 url(pg,'studio/talents','.studio');press(pg,'Retirer Mariage');panel(pg,'budget');assert pg.locator('.dial-tool').count()==0;press(pg,'Activer Mariage');pg.locator('.stats').wait_for();assert storage(pg)['snapshot']['wedding']['guests'][0]['rsvp']=='confirmed';project_id=storage(pg)['id'];display(pg,'3D');pg.locator('.metal-bed canvas').wait_for(timeout=35000);pg.locator('.wheel-core canvas').wait_for(timeout=35000);assert storage(pg)['id']==project_id;display(pg,'2D');assert storage(pg)['id']==project_id
 pg.reload();pg.wait_for_selector('.stats');assert storage(pg)['id']==project_id;pg.context.close();print('Sauvegarde chiffrée, restauration, isolation, retrait et réactivation, 2D/3D et rechargement OK')

def engines(b):
 pg=context(b,1350,820,True,True);activate(pg);panel(pg,'genesis');field(pg,'couple','Anna et Jules');field(pg,'guests',52);field(pg,'cap',26000);field(pg,'brief','Musique et fleurs');press(pg,'Comparer les scénarios');shown(pg,'Vos trois propositions');assert pg.locator('.drawer-scroll .info').count()==3;press(pg,'Valider et créer ce projet');pg.wait_for_url('**/#/application/me');assert storage(pg)['name'].startswith('Anna');
 panel(pg,'projets');press(pg,'Démonstration · Camille & Gabriel');pg.wait_for_url('**/#/application/me');assert storage(pg)['isDemo'];baseline=storage(pg)['snapshot']['wedding'];panel(pg,'jumeau');
 for option in pg.locator('select option').all():
  value=option.get_attribute('value');pg.locator('select').first.select_option(value);press(pg,'Simuler');shown(pg,'Garder le rapport');assert storage(pg)['snapshot']['wedding']==baseline
 confirm_save(pg,lambda:press(pg,'Garder le rapport dans ME'));panel(pg,'convergence');
 for option in pg.locator('select option').all():
  pg.locator('select').first.select_option(option.get_attribute('value'));press(pg,'Calculer les solutions');shown(pg,'Comment les solutions sont calculées')
 pg.locator('select').first.select_option(index=0);press(pg,'Calculer les solutions');confirm_save(pg,lambda:press(pg,'Garder cette piste dans ME'));panel(pg,'synapse');press(pg,'Rechercher et revérifier');assert len(storage(pg)['snapshot']['synapse']['experiences'])==1
 panel(pg,'autopilot');press(pg,'Vérifier mon mariage');confirm_save(pg,lambda:press(pg,'Valider les ajustements'));assert storage(pg)['snapshot']['autopilot']['totalCycles']==1
 panel(pg,'formules');pg.locator('summary').first.click();field(pg,'name','Calcul invités');pg.locator('[data-tool=invites]').click();pg.locator('[data-tool=budget]').click();confirm_save(pg,lambda:press(pg,'Créer l’automatisme'));pg.locator('summary').filter(has_text='Calcul invités').click();pg.locator('details[open]').last.get_by_text('Simuler',exact=True).click();assert storage(pg)['formulas'][0]['runCount']==0
 confirm_save(pg,lambda:pg.locator('details[open]').last.get_by_text('Calculs locaux',exact=True).click());assert storage(pg)['formulas'][0]['runCount']==1
 print('Genesis, jumeau (10), Convergence (3), Synapse, Autopilot et formule locale OK');pg.context.close()

def guide(b):
 pg=context(b,1440,900,True,True);activate(pg)
 for name in ['Créativité','Langues','Apprentissage']:press(pg,'Ajouter '+name)
 settings(pg,'Exports et sauvegardes');pg.get_by_role('link',name='Manuel personnalisé · PDF').click();pg.locator('.walkthrough .hit.ai').click();shown(pg,'Interroger AI');press(pg,'Étape suivante');slider(pg,'Invités dans l’exemple',80);shown(pg,'10 tables');press(pg,'Étape suivante');press(pg,'Tables');shown(pg,'Ouvrir Tables');press(pg,'Étape suivante');shown(pg,'Gardez une copie');press(pg,'Lire le manuel');pg.wait_for_selector('.folio');assert pg.locator('.manual-skill').count()==6;assert pg.locator('.explode-diagram > div').count()==5
 for name in ['Découvrir','Comprendre','Explorer','Approfondir','En détail']:
  press(pg,name);shown(pg,'Édition · '+name)
 shot(pg,'manuel',100);pdf=pg.pdf(path=dest/'manuel-a4.pdf',prefer_css_page_size=True,print_background=True);assert pdf.count(b'/MediaBox [0 0 594.95996 841.91998]')==6;pg.context.close()
 pg=context(b,375,812,True,True);url(pg,el='.story-copy');shot(pg,'mobile-2d',250);pg.keyboard.press('Tab');assert pg.evaluate("document.activeElement.matches(':focus-visible')");assert pg.locator('canvas').count()==1
 activate(pg);panel(pg,'planning');pg.locator('.open-shared-day').click();pg.locator('.moment').first.wait_for();assert pg.locator('.timepiece [data-graduation]').count()==144;assert pg.evaluate('document.body.scrollWidth<=innerWidth');shot(pg,'mobile-jour-j',230);pg.context.close();print('4 étapes du guide, 5 niveaux, impression, focus et mobile 375px OK')

def projections(b):
 pg=context(b,1280,800,True,True);url(pg,'application','.wheel');initial=storage(pg);w=initial['snapshot']['wedding'];press(pg,'Et si…');pg.wait_for_selector('.adjustments');total=pg.locator('.adjustments .info strong');before=total.inner_text()
 pg.get_by_role('slider',name='Invités prévus').press('ArrowRight');assert total.inner_text()!=before;guestCount=w['profile']['expectedGuests']+1
 pg.get_by_role('slider',name='Prix par repas').press('ArrowUp');pg.get_by_role('slider',name='Budget').press('ArrowUp');pg.get_by_role('slider',name='Places par table').press('ArrowUp');assert storage(pg)==initial
 press(pg,'Revenir au projet');assert total.inner_text()==before
 pg.get_by_role('slider',name='Invités prévus').press('ArrowRight');confirm_save(pg,lambda:press(pg,'Conserver ces réglages'));after=storage(pg);assert after['snapshot']['wedding']['profile']['expectedGuests']==guestCount and after['snapshot']['wedding']['guests']==w['guests']
 url(pg,'studio','.studio');pg.locator('.stage .hit.plus').click();press(pg,'Et si…');expect(pg.get_by_role('slider',name='Invités prévus')).to_have_value(str(guestCount));press(pg,'Horaires');a=pg.locator('.adjustments .info').first;old=a.inner_text();slider(pg,'Retard possible',50);assert old!=a.inner_text()
 press(pg,'Préférences');pg.get_by_role('switch',name='Indispensable').click();shown(pg,'indispensable');assert after==storage(pg);confirm_save(pg,lambda:press(pg,'Enregistrer cette préférence'));assert any(v['strength']=='indispensable' for v in storage(pg)['snapshot']['wedding']['preferences'])
 pg.get_by_role('link',name='Ouvrir mon mariage').first.click();pg.wait_for_selector('.workspace .wheel');assert storage(pg)['id']==initial['id'];pg.locator('.hit.plus').click();confirm_save(pg,lambda:press(pg,'Annuler la dernière modification'));assert storage(pg)['snapshot']['wedding']==after['snapshot']['wedding'];pg.context.close();print('Réception, horaires, préférences, validation, retour aux valeurs du projet et données partagées avec Studio OK')

def connexions(b):
 pg=context(b,1410,875,True,True);url(pg,'recit','.constellation')
 pg.get_by_role('link',name='Démo mariage').click();pg.wait_for_selector('.provider-list button');assert pg.locator('.provider-list button').count()==6
 initial=storage(pg);assert initial['isDemo'] and 'Camille' in initial['name']
 press(pg,'Vidéo');expect(pg.locator('.provider-list button')).to_have_count(1);press(pg,'Matt Mez Sax');shown(pg,'Direction artistique');assert storage(pg)==initial
 press(pg,'Simuler');expect(pg.locator('.network-ray')).to_have_count(6)
 def amount():return re.sub(r'\s','',pg.locator('.compare-summary strong').inner_text())
 assert amount()=='+650€';pg.get_by_role('switch',name='Soirée').click();assert amount()=='+1500€';shown(pg,'DJ Léa · 45 min');shown(pg,'Dépassement : 480')
 pg.get_by_role('textbox',name='Début · Vin d’honneur').fill('17:45');shown(pg,'dépasse de 45 min');press(pg,'Confirmer');expect(pg.locator('.human-check input')).to_be_disabled()
 pg.get_by_role('textbox',name='Début · Vin d’honneur').fill('16:15');press(pg,'Simuler');pg.get_by_role('switch',name='Tarifs').click();assert amount()=='0€';expect(pg.locator('.network-ray')).to_have_count(5);pg.get_by_role('switch',name='Tarifs').click()
 press(pg,'Voir dans Jour J');expect(pg.locator('.moment.trial-event')).to_have_count(2);assert pg.locator('[data-graduation]').count()==144
 pg.locator('.moment.trial-event').last.focus();pg.keyboard.press('Enter');shown(pg,'22h30 · Matt Mez Sax');assert storage(pg)==initial
 pg.locator('.preview-notice button').first.click();press(pg,'Passer en collaboration');expect(button(pg,'Valider la collaboration')).to_be_disabled()
 pg.locator('.human-check input').check();confirm_save(pg,lambda:press(pg,'Valider la collaboration'));shown(pg,'Collaboration validée localement')
 saved=storage(pg);assert len(saved['links'])==1 and saved['snapshot']['validations'][0]['status']=='approved'
 assert sum(l['actual'] for l in saved['snapshot']['wedding']['budget'])==25480
 assert len(saved['snapshot']['wedding']['timeline'])==len(initial['snapshot']['wedding']['timeline'])+2
 assert 'sax@example.invalid' not in json.dumps(saved)
 pg.reload();shown(pg,'Collaboration validée localement')
 for key,word in [('planning','Vin d’honneur'),('budget','850'),('musique','Jazz et bossa'),('logistique','Retour de scène'),('contrats','Fiche de scène'),('prestataires','sax@example.invalid')]:
  pg.locator('[data-tool='+key+']').click();ref=pg.locator('.reference-box').first;expect(ref).to_contain_text('Source : Matt Mez Sax');expect(ref).to_contain_text(word)
 pg.locator('.connected-dock button').first.click();press(pg,'Ouvrir cette capsule dans le Studio');pg.wait_for_selector('input[name=contact]');assert storage(pg)['id']=='sax'
 provider=storage(pg);assert not provider['snapshot']['wedding']['timeline']
 url(pg,'recit/6','.timepiece');shown(pg,'Votre journée.');expect(pg.locator('.timepiece [data-radial-item]')).to_have_count(2)
 press(pg,'Ouvrir ma journée');expect(pg.locator('.dial-tool')).to_have_count(8);expect(pg.locator('.moment.agreed-event')).to_have_count(2);shown(pg,'26 juin 2027');assert storage(pg)==provider
 press(pg,'Ouvrir le calendrier');expect(pg.locator('.shared-slots button')).to_have_count(2);pg.locator('.shared-slots button').last.click();expect(pg.locator('.day-info')).to_contain_text('22h30 · Camille & Gabriel · Soirée')
 pg.locator('[data-tool=offres]').click();shown(pg,'Gérer les formules');pg.locator('.hit.plus').click();pg.locator('.participation').click();shown(pg,'Collaboration validée localement');assert storage(pg)['id']==saved['id']
 pg.get_by_role('link',name='Studio').click();pg.locator('.stage .hit.plus').click();press(pg,'Connecter une capsule');press(pg,'Maison Verrier');press(pg,'Simuler');shown(pg,'Déjà inclus');assert amount()=='0€';expect(pg.locator('.connected-dock button')).to_have_count(2);press(pg,'Voir dans Jour J');expect(pg.locator('.day-info')).to_contain_text('19h00 · Maison Verrier');assert storage(pg)==saved
 press(pg,'Arrêter la simulation');press(pg,'Capsule · Matt Mez Sax');confirm_save(pg,lambda:press(pg,'Déconnecter Matt Mez Sax'));assert storage(pg)['snapshot']['wedding']==initial['snapshot']['wedding']
 pg.context.close();print('Six prestataires, talents, calculs saxophone, DJ, conflit, consentement, six sources, traiteur et déconnexion OK')

def identites(b):
 pg=context(b,375,812,True,True);url(pg,'recit','.constellation');pg.locator('.constellation .hit.plus').click();shown(pg,'Que souhaitez-vous faire ?');press(pg,'Ma capsule');field(pg,'name','Ma première identité');press(pg,'Créer ma capsule');pg.wait_for_selector('input[name=contact]')
 field(pg,'role','Interprète');field(pg,'contact','Contact local');field(pg,'background','Parcours secret');field(pg,'privatePrefs','Préférence personnelle');field(pg,'availability','Week-end')
 for skill in ['Solfège','Danse']:
  pg.get_by_label('Nouvelle compétence').fill(skill);press(pg,'Ajouter')
 photo=pg.locator('.stage .hit.me').screenshot();pg.locator('.private-picture input').set_input_files({'name':'portrait.png','mimeType':'image/png','buffer':photo});pg.wait_for_selector('.private-picture img')
 for name in ['Tarifs','Horaires','Coordonnées']:pg.get_by_role('switch',name=name).click()
 confirm_save(pg,lambda:press(pg,'Enregistrer ME'));press(pg,'Tarifs et formules dans AI');confirm_save(pg,lambda:pg.get_by_role('switch',name='Danse').click());press(pg,'Ajouter une formule');field(pg,'label','Spectacle');pg.get_by_role('checkbox',name='Danse').check();field(pg,'price',575);field(pg,'duration',45);confirm_save(pg,lambda:press(pg,'Enregistrer la formule'))
 source=storage(pg);profile=source['capsule'];assert profile['talents']==[] and profile['acquired']==['Solfège','Danse'] and profile['portrait'].startswith('data:image/jpeg;');assert profile['mobilized']==[1] and profile['offers'][0]['skillRefs']==[1];assert json.dumps(profile,ensure_ascii=False).count('Danse')==1
 pg.reload();expect(pg.get_by_role('switch',name='Danse')).to_have_attribute('aria-checked','true');expect(pg.get_by_role('switch',name='Solfège')).to_have_attribute('aria-checked','false')
 press(pg,'Choisir ma capsule ou un espace');press(pg,'Projet');field(pg,'name','Fête');field(pg,'objectives','Préparer le spectacle');field(pg,'cap',1000);press(pg,'Créer cet espace');pg.wait_for_selector('input[name=contact]');target=storage(pg);assert target['id']!=source['id']
 press(pg,'Mes cercles');press(pg,'Compétences + besoins');need=pg.get_by_label('Besoin du projet');need.fill('Solfège');expect(pg.locator('.association-preview .identity-entry')).to_have_count(0);need.fill('Danse');expect(pg.locator('.association-preview .identity-entry')).to_contain_text('Ma première identité');assert storage(pg)==target
 pg.locator('.stage .hit.plus').click();press(pg,'Connecter une capsule');pg.get_by_role('button',name='Participer avec ma capsule',exact=False).click();press(pg,'Simuler');assert not pg.locator('.reference-box').count()
 pg.get_by_label('Rôle dans cet espace').fill('Soliste')
 for name in ['Tarifs','Horaires','Coordonnées']:pg.get_by_role('switch',name=name).click()
 shown(pg,'Marge : 425');assert storage(pg)==target
 press(pg,'Passer en collaboration');pg.locator('.human-check input').check();confirm_save(pg,lambda:press(pg,'Valider la collaboration'))
 agreed=storage(pg);assert agreed['links'][0]['source']==source['id'] and agreed['snapshot']['wedding']['budget'][0]['actual']==575
 assert agreed['links'][0]['role']=='Soliste' and not any(v in json.dumps(agreed,ensure_ascii=False) for v in ['Parcours secret','Solfège','data:image','Préférence personnelle','Contact local'])
 pg.get_by_role('link',name='Ouvrir mon cadran',exact=True).click();pg.wait_for_url('**/#/application');press(pg,'Journée');expect(pg.locator('.day-info')).to_contain_text('16h00 · Ma première identité');assert pg.evaluate('document.body.scrollWidth<=innerWidth')
 panel(pg,'prestataires');shown(pg,'Contact local');peer=pg.context.new_page();peer.set_default_timeout(7500);url(peer,'studio/capsules','.kind-grid');peer.locator('.rail .row-btn').filter(has_text='Ma première identité').first.click();peer.locator('.stage .hit.me').click();field(peer,'contact','Adresse mise à jour');confirm_save(peer,lambda:press(peer,'Enregistrer ME'))
 shown(pg,'Adresse mise à jour');assert storage(pg)==agreed and storage(peer)['id']==source['id']
 peer.get_by_role('switch',name='Coordonnées').click();confirm_save(peer,lambda:press(peer,'Enregistrer ME'));shown(pg,'Accès retiré');expect(pg.locator('.reference-box')).not_to_contain_text('Adresse mise à jour');assert storage(pg)==agreed
 press(peer,'Choisir ma capsule ou un espace');press(peer,'Association');field(peer,'name','Chorale');press(peer,'Créer cet espace');peer.get_by_role('button',name='Participer avec ma capsule',exact=False).click();press(peer,'Simuler');peer.get_by_role('switch',name='Spectacle').click();peer.get_by_label('Rôle dans cet espace').fill('Trésorière');press(peer,'Confirmer');peer.locator('.human-check input').check();confirm_save(peer,lambda:press(peer,'Valider la collaboration'))
 association=storage(peer);assert association['links'][0]['role']=='Trésorière' and association['links'][0]['source']==source['id'] and not association['snapshot']['wedding']['budget']
 press(peer,'Choisir ma capsule ou un espace');press(peer,'Ma capsule');peer.wait_for_selector('.private-picture img');assert storage(peer)['id']==source['id']
 peer.locator('.stage .hit.plus').click();expect(peer.locator('.participation')).to_have_count(2);shown(peer,'Rôle · Soliste');shown(peer,'Rôle · Trésorière')
 peer.reload();expect(peer.locator('.participation')).to_have_count(2);peer.get_by_role('link',name='Mon espace').click();peer.wait_for_url('**/#/application');peer.wait_for_selector('.dial-tool');assert storage(peer)['id']==source['id'] and peer.locator('.dial-tool').count()==8
 peer.locator('.title-link').click();peer.locator('.rail .row-btn').filter(has_text='Mon mariage').first.click();expect(peer.locator('.dial-tool')).to_have_count(12)
 pg.context.close();print('Identité unique, photo privée, deux espaces et rôles, tarifs, créneau et retrait des coordonnées entre onglets du même profil OK')

def couches(b):
 pg=context(b,1390,890,True,True);url(pg,'studio','.studio');initial=storage(pg)
 expect(pg.locator('.layers-view .info-disc')).to_have_count(16)
 visible=pg.locator('.layers-view .info-disc[aria-hidden=false]');expect(visible).to_have_count(1);expect(visible).to_have_attribute('data-layer-id','identite')
 face=pg.locator('.layers-view .me-portrait');face.click();expect(visible).to_have_count(3)
 xs=pg.locator('.circle-stack').evaluate_all('stacks=>stacks.map(s=>s.getBoundingClientRect().x)');assert xs[0]<xs[1]<xs[2]
 for group,count in [('AI',5),('+',6),('ME',5)]:
  stack=pg.locator(f'.layers-view .circle-stack[data-part="{group}"]');press(pg,'Éclater '+group)
  expect(stack).to_have_attribute('data-spread','true');expect(visible).to_have_count(count+2);press(pg,'Assembler '+group);expect(visible).to_have_count(3)
 press(pg,'Replier');expect(visible).to_have_count(1);visible.press('Enter');expect(visible).to_have_count(3);press(pg,'Tout éclater');expect(visible).to_have_count(16)
 for part in ['talents','services','mobilisables','formules','possibilites','organisation','calendrier','connexions','projets','simulations','decisions','parcours','acquis','documents','preferences','identite']:
  disc=pg.locator('[data-layer-id='+part+']');disc.click();expect(disc).to_have_attribute('aria-pressed','true');section=pg.locator('[data-focus-section='+part+']');expect(section).to_be_visible();section.locator('.load').wait_for(state='detached');expect(section).not_to_be_empty()
 press(pg,'Tout assembler');expect(visible).to_have_count(3)
 pg.get_by_label('Rotation des trois cercles').press('End');expect(pg.get_by_label('Rotation des trois cercles')).to_have_value('43')
 press(pg,'Recentrer les cercles');press(pg,'Éclater ME');assert storage(pg)==initial
 press(pg,'Relier');pg.get_by_label('Relier à une couche').select_option('talents');pg.wait_for_selector('.paper-proof');confirm_save(pg,lambda:press(pg,'Relier ces couches'))
 assert storage(pg)['capsule']['layerLinks']==[['identite','talents']]
 pg.reload();expect(pg.locator('.layer-fibres path[data-from=circle]')).to_have_count(2)
 press(pg,'AI · Talents et savoir-faire');expect(pg.locator('[data-focus-section=talents]')).to_be_visible();press(pg,'Identité + créativité')
 confirm_save(pg,lambda:press(pg,'Délier ces couches'));assert not storage(pg)['capsule']['layerLinks']
 press(pg,'Associations');press(pg,'Replier');pg.locator('.signature .hit.ai').click();pg.wait_for_selector('input[name=talent]');assert storage(pg)['id']==initial['id']
 pg.context.close();print('Studio : ME seul, déploiement, repli, 16 couches indépendantes, rotation, liaison privée, retrait et retour à la capsule officielle OK')

def portraits(b):
 pg=context(b,375,812,True,True);url(pg,'studio/couches','.layers-view');initial=storage(pg)
 photo=pg.locator('.layers-view image').screenshot()
 def upload(name):
  file=pg.get_by_label('Ajouter '+name,exact=True)
  confirm_save(pg,lambda:file.set_input_files({'name':'visuel.png','mimeType':'image/png','buffer':photo}))
  profile=storage(pg)['capsule'];assert profile['portrait'].startswith('data:image/jpeg;') and not profile.get('portraitPublic')
  expect(pg.locator('.layers-view image')).to_have_attribute('href',profile['portrait'])
 def share():confirm_save(pg,lambda:pg.get_by_role('switch',name='Afficher dans l’annuaire local').click())
 def row(name):return pg.locator('.identity-entry').filter(has=pg.locator('.row-btn').filter(has_text=name)).first
 upload('la photo du couple');assert storage(pg)['id']==initial['id']
 press(pg,'Choisir ma capsule ou un espace');press(pg,'Association');field(pg,'name','Orchestre');press(pg,'Créer cet espace');pg.wait_for_selector('input[name=contact]');pg.get_by_role('link',name='Studio').click();upload('le logo');share()
 press(pg,'Choisir ma capsule ou un espace');expect(row('Orchestre').locator('image')).to_have_count(1);expect(row('Mon mariage').locator('image')).to_have_count(0)
 pg.get_by_role('link',name='Studio').click();share();press(pg,'Choisir ma capsule ou un espace');expect(row('Orchestre').locator('image')).to_have_count(0)
 press(pg,'Ma capsule');field(pg,'name','Iris');press(pg,'Créer ma capsule');pg.wait_for_selector('input[name=contact]');pg.get_by_role('link',name='Studio').click();upload('ma photo');share()
 pg.reload();pg.wait_for_selector('.layers-view image');press(pg,'Choisir ma capsule ou un espace');expect(row('Iris').locator('image')).to_have_count(1)
 row('Mon mariage').locator('.row-btn').click();url(pg,'studio/connexions','.provider-list');saved=storage(pg);sax=pg.locator('.provider-list .identity-entry').filter(has_text='Matt Mez Sax').first
 sax.locator('image').click();sax.locator('[data-part=AI]').click();expect(sax.locator('.identity-readout')).to_contain_text('Photographie');sax.locator('[data-part=ME]').click();expect(sax.locator('.identity-readout')).to_contain_text('Identité')
 press(pg,'Replier les cercles de Matt Mez Sax');expect(sax).to_have_attribute('data-revealed','false');sax.locator('image').click();sax.locator('[data-part="+"]').click();sax.get_by_text('Explorer la collaboration').click();pg.wait_for_url('**/#/studio/connexion/sax');pg.wait_for_selector('.converging-lines .inlet')
 assert pg.locator('.converging-lines .inlet').evaluate_all('ps=>ps.every(p=>p.dataset.to==="circle"&&p.getAttribute("d").endsWith("L500 500"))')
 assert storage(pg)==saved and pg.evaluate('document.body.scrollWidth<=innerWidth')
 pg.context.close();print('Portrait, couple et logo sur mobile, persistance, autorisation et retrait, annuaire interactif et convergence par + sans écriture OK')

def exemples(b):
 pg=context(b,375,812,True,True);url(pg,'recit','.constellation');initial=storage(pg)
 expect(pg.locator('.thread-line[data-to=circle]')).to_have_count(4)
 def example(title):
  press(pg,'Exemples');expect(pg.locator('.example-index button')).to_have_count(20)
  pg.locator('.example-index').get_by_role('button',name=title,exact=True).click();pg.get_by_role('heading',name=title,exact=True).wait_for();pg.wait_for_selector('.live-story')
  assert pg.evaluate('document.body.scrollWidth<=innerWidth')
 def values():return [re.sub(r'\s','',s) for s in pg.locator('.live-story .explain-step b').all_text_contents()]
 example('Le faire-part');pg.get_by_label('Date du mariage').fill('2028-02-17');pg.get_by_label('Lieu de réception').fill('Cour bleue');expect(pg.locator('.paper-proof')).to_contain_text('17 février 2028 · Cour bleue')
 press(pg,'Le mini-site');expect(pg.locator('.micro-site')).not_to_contain_text('Cour bleue');press(pg,'Lieu');press(pg,'Programme');expect(pg.locator('.micro-site')).to_contain_text('Cour bleue');expect(pg.locator('.micro-site')).to_contain_text('Cérémonie');expect(pg.locator('.micro-site')).not_to_contain_text('2028')
 example('Les invitations');press(pg,'Présent');assert values()==['73','10585€','24125€'];press(pg,'Absent');assert values()==['72','10440€','23980€']
 example('Le plan de table');assert values()[1]=='9/8';slider(pg,'Invités à ajouter',0);assert values()[1]=='8/8'
 example('Le budget');pg.locator('.live-story select').select_option('duo');assert values()==['25480€','13590€','480€']
 example('La cagnotte');slider(pg,'Part financée par la cagnotte',100);assert values()[2]=='0€'
 example('Les discours');slider(pg,'Durée du discours',60);assert values()[2]=='22h30';press(pg,'Retirer du programme simulé');assert values()[2]=='22h00'
 example('La musique');pg.locator('.live-story select').select_option(index=1);slider(pg,'Ambiance',5);assert values()[1]=='5/5'
 example('La météo');slider(pg,'Probabilité de pluie',60);assert values()[1:] == ['Intérieur','4']
 example('Les souvenirs');pg.locator('.share-checks button').first.click();assert values()==['5','4','1'];pg.locator('.share-checks button').first.click();assert values()[2]=='0'
 example('Les remerciements');pg.get_by_label('Mot personnel').fill('un grand merci');press(pg,'Préparer sans envoyer');assert values()[2]=='Prêt';expect(pg.locator('.scene-effect')).to_contain_text('un grand merci')
 example('Les prestataires');pg.locator('.live-story select').select_option('sax:soir');assert values()[:2]==['22h30','+850€'];press(pg,'Déconnecter Matt Mez Sax');expect(pg.locator('.fork')).to_have_count(0);press(pg,'Connecter Matt Mez Sax');expect(pg.locator('.fork path[data-from=circle]')).to_have_count(3)
 assert storage(pg)==initial;pg.locator('.live-story>.btn').click();pg.wait_for_selector('.moment.trial-event');expect(pg.locator('.day-info')).to_contain_text('22h30 · Matt Mez Sax');expect(pg.locator('.moment-relations')).to_contain_text('DJ Léa');assert not storage(pg).get('links')
 press(pg,'Arrêter la simulation');press(pg,'Et si…');pg.locator('.experience-links').get_by_role('button',name='Le faire-part').click();expect(pg.locator('.paper-proof')).to_be_visible()
 pg.context.close();print('Vingt exemples accessibles, douze simulations interactives, consentement, incidence chiffrée, aucune écriture, passage au Jour J et à Et si… OK')

def couronnes(b):
 pg=context(b,1366,840,True,True);url(pg,'recit/6','.timepiece');p=storage(pg)
 def marks():
  expect(pg.locator('.timepiece [data-graduation]')).to_have_count(144);expect(pg.locator('.timepiece .hour-numeral')).to_have_count(24)
  assert pg.locator('.moment').count()==pg.locator('.slot-arc').count()>0
 marks();press(pg,'Agrandir les couronnes');marks();press(pg,'Retrouver les outils');press(pg,'Moments');expect(pg.locator('.moment[data-layer=moments]')).to_have_count(0);press(pg,'Moments')
 pg.get_by_label('Vitesse de lecture').select_option('15');t=pg.locator('.center-hour').inner_text();press(pg,'Lecture');pg.wait_for_timeout(1230);press(pg,'Pause');assert pg.locator('.center-hour').inner_text()!=t
 pg.locator('[data-radial-item=e4]').click();press(pg,'Simulé');slider(pg,'Retard à essayer',60);expect(pg.locator('.center-hour')).to_have_text('16h00');assert storage(pg)==p
 press(pg,'Ouvrir le jour J');pg.wait_for_selector('.day-info');marks();expect(pg.locator('.center-hour')).to_have_text('16h00');press(pg,'Réel');pg.get_by_label('Début constaté').fill('15:31');confirm_save(pg,lambda:press(pg,'Noter l’heure'))
 assert storage(pg)['snapshot']['wedding']==p['snapshot']['wedding'];assert storage(pg)['actualStarts']=={'e4':931}
 url(pg,'studio/jour-j/e4/reel','.stage .timepiece');marks();expect(pg.locator('.center-hour')).to_have_text('15h31');press(pg,'Prévu');expect(pg.locator('.center-hour')).to_have_text('15h00')
 press(pg,'Simulé');slider(pg,'Retard à essayer',35);pg.get_by_role('link',name='Ouvrir mon mariage').click();pg.wait_for_selector('.workspace .timepiece');expect(pg.locator('.center-hour')).to_have_text('15h35');expect(pg.locator('.day-info')).to_contain_text('Simulation · aucun engagement');assert storage(pg)['actualStarts']=={'e4':931}
 panel(pg,'planning');field(pg,'name','Toast');field(pg,'at','15:45');field(pg,'zone','Salon');field(pg,'duration','10');pg.get_by_text('Contraintes horaires',exact=True).click();pg.locator('select[name=after]').select_option('e4');confirm_save(pg,lambda:press(pg,'Ajouter au calendrier'))
 toast=storage(pg)['snapshot']['wedding']['timeline'][-1];assert toast['dependsOnEventIds']==['e4']
 panel(pg,'jour-j/e4/30');expect(pg.locator('.moment-relations')).to_contain_text('Toast');expect(pg.locator('.moment-relations')).to_contain_text('Conditionne');expect(pg.locator('.moment-relations')).to_contain_text('16h15')
 pg.context.close();print('Jour J commun : 24 h, 144 graduations, lecture, zoom, couronnes, prévu/simulé/réel, persistance et dépendance personnalisée OK')

def without_webgl(b):
 pg=context(b,390,844,False,True);url(pg,'application','.light-wheel')
 press(pg,'Réglages');expect(button(pg,'3D')).to_be_disabled();press(pg,'Fermer');assert pg.locator('.dial-tool').count()==12
 before=storage(pg);pg.locator('.hit.plus').click();press(pg,'Ajouter un moment');expect(pg.locator('.tool-overview input[name=name]')).to_be_focused()
 assert pg.evaluate('document.body.scrollWidth <= innerWidth');press(pg,'Jour J');pg.wait_for_selector('.moment');assert pg.locator('.wheel [data-graduation]').count()==144
 assert before==storage(pg);pg.context.close();print('WebGL désactivé dans Chromium : repli 2D, +, calendrier et données intactes OK')

if __name__=='__main__':
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
  try:
   for fn in [story,industrial,workshop,engines,guide,projections,connexions,identites,couches,portraits,exemples,couronnes]:
    if len(sys.argv)<3 or fn.__name__ in sys.argv[2:]:fn(b)
  except Exception:
   if b.contexts:
    pg=b.contexts[-1].pages[-1];print(pg.url,pg.locator('body').inner_text()[-820:]);pg.screenshot(path=dest/'erreur.png')
   raise
  finally:b.close();print('Erreurs de la page :',errors)
  if len(sys.argv)<3 or 'without_webgl' in sys.argv[2:]:
   b=p.chromium.launch(headless=True,args=['--disable-webgl'])
   try:without_webgl(b)
   finally:b.close();print('Erreurs sans WebGL :',errors)
 assert not errors
