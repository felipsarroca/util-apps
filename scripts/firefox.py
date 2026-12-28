# SPDX-License-Identifier: AGPL-3.0-or-later
"""Build Firefox releases from the same TypeScript sources without touching Chrome."""
import json, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
pin = {
    'ca':'Obre Extensions, desplega el menú de Captura i fixa-la a la barra d’eines.',
    'es':'Abre Extensiones, despliega el menú de Captura y fíjala en la barra de herramientas.',
    'en':'Open Extensions, open the Captura menu and pin it to the toolbar.',
    'gl':'Abre Extensións, abre o menú de Captura e fíxaa na barra de ferramentas.',
    'eu':'Ireki Hedapenak, zabaldu Capturaren menua eta ainguratu tresna-barran.',
    'fr':'Ouvrez Extensions, puis le menu de Captura et épinglez-la à la barre d’outils.',
    'it':'Apri Estensioni, apri il menu di Captura e aggiungila alla barra degli strumenti.',
    'pt':'Abra Extensões, abra o menu do Captura e fixe-o na barra de ferramentas.',
}

def replace(path, old, new):
    text = path.read_text('utf8')
    if old not in text:
        raise ValueError(f'Check Firefox adaptation of {path.name}: {old}')
    path.write_text(text.replace(old,new),'utf8',newline='\n')

def pack(directory, file):
    with zipfile.ZipFile(file,'w',zipfile.ZIP_DEFLATED) as z:
        for path in sorted(directory.rglob('*')):
            if path.is_file():
                z.write(path,path.relative_to(directory))

def build(name):
    project = root/name
    work = Path(tempfile.mkdtemp(prefix=name+'-firefox-'))
    print(work)
    for folder in ['src','public','tests','pages']:
        if (project/folder).is_dir():
            shutil.copytree(project/folder,work/folder,ignore=shutil.ignore_patterns('__pycache__','*.pyc','e2e'))
    for pattern in ['package*.json','*.config.ts','tsconfig.json','LICENSE']:
        for f in project.glob(pattern):
            shutil.copy(f,work)
    path=work/'public/manifest.json'
    m=json.loads(path.read_bytes())
    version=m['version']
    out=project/'firefox'/version
    out.mkdir(exist_ok=True,parents=True)
    prefix=out/f'{name}-Firefox-{version}'
    m.pop('minimum_chrome_version',None)
    m['browser_specific_settings']={'gecko':{'id':name.lower()+'@felipsarroca.github.io','strict_min_version':'140.0','data_collection_permissions':{'required':['none']}}}
    m['background']={'scripts':['background.js'],'type':'module'}
    src=work/'src'
    bg=src/'background/background.ts'
    if name=='Captura':
        m['permissions'].append('clipboardWrite')
        for part in ['welcome','popup']:
            replace(src/part/(part+'.ts'),"chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })","(chrome.commands as typeof chrome.commands & { openShortcutSettings(): Promise<void> }).openShortcutSettings()")
        replace(bg,'chrome-extension|edge','chrome-extension|moz-extension|edge')
        replace(bg,'(chromewebstore',r'(addons\.mozilla\.org|chromewebstore')
        replace(work/'pages/welcome.html','Chrome','Firefox')
        for f in work.glob('vite*.ts'):
            if 'chrome116' in f.read_text('utf8'):
                replace(f,'chrome116','firefox140')
        replace(work/'package.json',' && node scripts/zip.mjs','')
    elif name=='Traces':
        for html in ['classe.html','replay.html','sidepanel.html']:
            shutil.copy(project/html,work)
        m['permissions'].remove('sidePanel')
        m['host_permissions'].remove('https://felipsarroca.github.io/*')
        m['sidebar_action']={'default_panel':m.pop('side_panel')['default_path'],'default_title':'Traces','open_at_install':False}
        replace(bg,'chrome.sidePanel?.open({ tabId }).catch(() => {});','chrome.sidebarAction.open().catch(() => {});')
        replace(bg,'chrome.sidebarAction.open()',"(chrome as unknown as { sidebarAction: { open(): Promise<void> } }).sidebarAction.open()")
        replace(src/'core/updateCheck.ts','return Boolean((chrome.runtime.getManifest() as { update_url?: string }).update_url);','return chrome.runtime.getURL("").startsWith("moz-extension:") || Boolean((chrome.runtime.getManifest() as { update_url?: string }).update_url);')
    for f in (src/'i18n/messages').glob('*.ts'):
        if 'Chrome' in f.read_text('utf8'):
            s=f.read_text('utf8').replace('Chrome Web Store','Firefox Add-ons').replace('Google Chrome','Firefox').replace('Chrome','Firefox')
            if name=='Captura':
                s=re.sub(r'(?m)^  welcome_pinText: .*$', '  welcome_pinText: '+json.dumps(pin[f.stem],ensure_ascii=False)+',',s)
            f.write_text(s,'utf8',newline='\n')
    path.write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n','utf8',newline='\n')
    (work/'BUILD.md').write_text('Node.js 22.23.1 on Windows. From this folder run npm ci, npm test and npm run build. Copy LICENSE to extension/. Package its contents with manifest.json at the root.\n','utf8')
    pack(work,str(prefix)+'-fonts.zip')
    for args in [['ci','--no-fund','--no-audit','--ignore-scripts'],['test'],['run','build']]:
        r=subprocess.run(['npm.cmd',*args],cwd=work,capture_output=True)
        if r.returncode:
            print((r.stdout+r.stderr).decode('utf8','replace')[-1600:])
            r.check_returncode()
        print([l.strip() for l in r.stdout.decode('utf8','replace').splitlines() if 'passed' in l])
    shutil.copy(work/'LICENSE',work/'extension')
    pack(work/'extension',str(prefix)+'.xpi')
    lint=subprocess.run(['web-ext.cmd','lint','--no-config-discovery','--source-dir','extension','--output','json'],cwd=work,capture_output=True,env={**os.environ,'NO_UPDATE_NOTIFIER':'1'})
    report=json.loads(lint.stdout)
    print(report['summary'],str(report['errors'])[:500])
    lint.check_returncode()

for project in sys.argv[1:] or ['Captura','Traces']:
    if project not in ('Captura','Traces'): raise ValueError(project)
    build(project)
