#!/bin/sh
# Monta a demonstração (só navegador, sem casa de verdade) em demonstracao/pronta
cd "$(dirname "$0")" && rm -rf pronta && mkdir -p pronta/comum && cp ../comum/*.js pronta/comum/ && cp api.js pronta/api.js && cp ../web/icone.svg pronta/
python3 - <<'P'
import re
s=open('../web/app.js').read().replace("from '/comum/","from './comum/").replace("from '/escuta.js'","from './escuta.js'").replace('src="/icone.svg"','src="icone.svg"')
s=s.rstrip()+"\nglobalThis.recomecar = () => { aba = 'casa'; fala.hidden = true; comecar(); };\n"
open('pronta/app.js','w').write(s)
open('pronta/escuta.js','w').write(open('../web/escuta.js').read().replace("from '/comum/","from './comum/"))
c=open('../web/app.css').read()
l=re.search(r':root\{color-scheme:light dark;(.*?)\}',c).group(1); d=re.search(r'dark\)\{:root\{(.*?)\}\}',c).group(1)
c+=f"\n:root[data-theme=light]{{color-scheme:light;{l}}}\n:root[data-theme=dark]{{color-scheme:dark;{d}}}\n#demo{{max-width:640px;margin:0 auto;padding:12px 16px 0;display:flex;gap:10px;align-items:center;justify-content:space-between;font-size:14px;color:var(--fraca)}}#demo label{{margin:0;display:flex;align-items:center;gap:8px;font-size:14px}}#demo select{{margin:0;min-height:44px;width:auto}}\nmain{{padding-top:10px}}\n"
open('pronta/app.css','w').write(c)
h=open('../web/index.html').read()
b=h[h.index('<main'):h.index('<script type')]
open('pronta/index.html','w').write('''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Central da casa</title>
<meta name="claude:search" content="Demonstração de uma central de casa inteligente em português: aparelhos em janelas que acendem, conversa por texto, gasto de energia, câmera, rotinas e níveis de acesso. Tudo é simulado no navegador; nada liga aparelho de verdade.">
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="demo"><span>Demonstração, com aparelhos e números de exemplo</span><label>Ver como<select id="verComo"><option value="dono">Dono</option><option value="morador">Morador</option><option value="visitante">Visitante</option><option value="crianca">Criança</option><option value="leitura">Só ver</option></select></label></div>
'''+b+'''<script type="module" src="api.js"></script>
</body>
</html>
''')
P
