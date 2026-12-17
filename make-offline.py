"""Bundle the static game for local play. Requires Python 3."""
import re, base64
from pathlib import Path
root = Path(__file__).resolve().parent
src = root / 'dist'
html = (src / 'index.html').read_text(encoding='utf8')
scripts = re.findall(r'<script defer src="([^"]+)"></script>',html)
html = re.sub(r'  <(?:script defer|link rel="preload").*?\n','',html)
css = (src/'style.css').read_text(encoding='utf8')
html = html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
code = ''.join('<script>\n'+(src/name).read_text(encoding='utf8')+'\n</script>\n' for name in scripts)
html = html.replace('</body>',code+'</body>')
html = html.replace('src="assets/prolog-manga-01.webp"', 'src="data:,"')
for file in (src/'assets').iterdir():
    if file.suffix == '.txt':
        html = html.replace('</head>','<!--\n'+file.read_text(encoding='utf8')+'\n-->\n</head>')
        continue
    mime = {'.png':'image/png','.ttf':'font/ttf','.webp':'image/webp'}[file.suffix]
    html = html.replace('assets/'+file.name,'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode())
(root.parent/'Never-Ending-Leveling-v12.html').write_text(html,encoding='utf8')
