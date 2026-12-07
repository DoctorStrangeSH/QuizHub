"""Export the preview as a single offline HTML file without third-party assets."""
from base64 import b64encode
import json
from pathlib import Path
import sys

src=Path(__file__).resolve().parents[1]/'previews'
page=(src/'media-round.html').read_text(encoding='utf-8')
style=(src/'media-round.css').read_text(encoding='utf-8')
data=(src/'media-round-data.js').read_text(encoding='utf-8').replace('export const clues','const mixedClues',1)
hits=(src/'media-hit-data.js').read_text(encoding='utf-8').replace('export const hitClues','const hitClues',1)
js=(src/'media-round.js').read_text(encoding='utf-8')
media={}
for p in sorted((src/'media').iterdir()):
    formats={'.mp3':'audio/mpeg','.webp':'image/webp'}
    if p.suffix in formats:
        media[p.name]='data:'+formats[p.suffix]+';base64,'+b64encode(p.read_bytes()).decode('ascii')
js=js.replace("import { clues as mixedClues } from './media-round-data.js';",data+'\nconst offlineMedia = '+json.dumps(media)+';')
js=js.replace("import { hitClues } from './media-hit-data.js';",hits)
js=js.replace("new URL('./media/' + q.file, import.meta.url).href",'offlineMedia[q.file]')
js=js.replace("new URL('./media/record-sleeve.webp',import.meta.url).href","offlineMedia['record-sleeve.webp']")
page=page.replace('<link rel="stylesheet" href="./media-round.css">','<style>'+style+'</style>')
page=page.replace('<script type="module" src="./media-round.js"></script>','<script type="module">'+js.replace('</script','<\\/script')+'</script>')
page=page.replace('<a href="../" class="brand">','<span class="brand">').replace(' QuizHub</a>',' QuizHub</span>')
Path(sys.argv[1] if len(sys.argv)>1 else 'quizhub-media-offline.html').write_text(page,encoding='utf-8')
