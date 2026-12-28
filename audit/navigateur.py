"""Recette sur le vrai build statique, sans serveur ou compte externe.
Dépendance test facultative : playwright (Python) avec Chromium déjà installé.
Exemple depuis la racine: python tests/navigateur.py dist
"""
import json, time, sys, os, mimetypes
from urllib.parse import urlparse
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve()
dest=Path(os.environ.get('AIME_SHOTS','/tmp/aime-shots'));dest.mkdir(exist_ok=True,parents=True)
base='https://atelier.test/'
errors=[]
def context(browser,w=1440,h=900,flat=False,reduce=False):
 ctx=browser.new_context(viewport={'width':w,'height':h},locale='fr-FR',reduced_motion='reduce' if reduce else 'no-preference',accept_downloads=True)
 def send(route):
  u=urlparse(route.request.url);p=root/(u.path.strip('/') or 'index.html');
  if u.hostname!='atelier.test' or not p.is_file() or root not in p.resolve().parents:
   errors.append('unexpected request '+route.request.url);route.abort();return
  route.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
 ctx.route('**/*',send);page=ctx.new_page();page.set_default_timeout(12000 if flat else 35000)
 if flat:page.add_init_script('localStorage.setItem("aime.living.access",JSON.stringify({flat:true}))')
 page.on('pageerror',lambda e:errors.append(str(e)+' '+str(e.stack)[:450]));page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 page.on('dialog',lambda d:d.accept());return page

def url(page,path='recit',el='main'):
 if page.url=='about:blank':page.goto(base+'#/'+path)
 else:page.evaluate('(p)=>location.hash="/"+p',path)
 page.wait_for_selector(el)

def shot(page,name,ms=600):
 page.wait_for_timeout(ms);file=dest/(name+'.png');page.screenshot(path=file);print(name, page.evaluate('''() => [document.body.scrollWidth,innerWidth,innerHeight,document.querySelector('h1,h2')?.innerText,document.querySelectorAll('.circle-view canvas').length]'''),flush=True)

def visual(b):
 page=context(b);url(page,el='.story-copy');shot(page,'desktop',1800);page.set_viewport_size({'width':1280,'height':720});shot(page,'laptop',800)
 page.get_by_role('link',name='Studio',exact=True).click();page.wait_for_selector('.studio');shot(page,'studio',800)
 page.locator('.stage .hit.ai').click();page.get_by_role('button',name='Ajouter Musique').click();page.wait_for_timeout(300);page.get_by_role('link',name='Mon espace',exact=True).click();page.wait_for_selector('.wheel');shot(page,'application',1250)
 url(page,'application/budget','.stats');shot(page,'budget',850);url(page,'application/planning','.open-shared-day');shot(page,'planning',850)
 page.locator('.open-shared-day').click();page.wait_for_selector('.day .timepiece');shot(page,'jour-j',850)
 page.context.close();page=context(b,390,844);url(page);shot(page,'mobile',1500);url(page,'studio','.studio');shot(page,'studio-mobile',850);url(page,'application','.wheel');shot(page,'app-mobile',900);page.context.close();page=context(b,1440,900,True);url(page);shot(page,'flat',1050);page.context.close()
if __name__=='__main__':
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
  try:visual(b)
  finally:b.close();print('Erreurs :',errors)
 assert not errors
