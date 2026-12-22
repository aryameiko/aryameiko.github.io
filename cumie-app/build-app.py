# Membuat folder www/ untuk aplikasi Android/iOS dari game3d.html.
# Bisa dijalankan dari folder ini (proyek Cumie) atau di repo situs (memakai ../cumie-3d sebagai sumber).
import os,re,shutil,subprocess,sys
here=os.path.dirname(os.path.abspath(__file__));www=os.path.join(here,'www')
shutil.rmtree(www,ignore_errors=True)
bw=os.path.join(here,'..','build-web.py')
if os.path.exists(bw):
    subprocess.check_call([sys.executable,bw,www])
    web=os.path.join(here,'..','web')
    for f in ('three.module.js','icon-192.png','icon-512.png'):shutil.copy(os.path.join(web,f),www)
else:
    shutil.copytree(os.path.join(here,'..','cumie-3d'),www)
for f in ('sw.js','manifest.webmanifest','og.jpg'):
    p=os.path.join(www,f)
    if os.path.exists(p):os.remove(p)
p=os.path.join(www,'index.html');s=open(p).read()
s=re.sub(r"<script>if\('serviceWorker' in navigator\).*?</script>\n?","",s)
s=s.replace('<link rel="manifest" href="manifest.webmanifest">','')
s=s.replace('<script>window.CUMIE_FB=','<script>window.CUMIE_APP=1;window.CUMIE_FB=',1)
# huruf ikut di dalam aplikasi, jadi tidak ada permintaan ke Google Fonts
s,n=re.subn(r'<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?','',s);assert n>=1
os.makedirs(os.path.join(www,'fonts'),exist_ok=True)
css=''
for w in (500,700,800):
    shutil.copy(os.path.join(here,'fonts',f'baloo2-{w}.ttf'),os.path.join(www,'fonts'))
    css+=f"@font-face{{font-family:'Baloo 2';font-weight:{w};font-display:swap;src:url(fonts/baloo2-{w}.ttf) format('truetype')}}"
s=s.replace('</head>','<style>'+css+'</style></head>',1)
assert 'fonts.googleapis' not in s and 'window.CUMIE_APP=1' in s
open(p,'w').write(s)
print('www siap:',www)
