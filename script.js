/* Doos OS 2.0 — lightweight browser desktop. No framework or external runtime. */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const state = { windows:new Map(), z:20, seq:0, active:null, db:null, user:localStorage.getItem('doos_user')||'Usuário', settings:{theme:localStorage.getItem('doos_theme')||'dark'} };
  const apps = {
    explorer:{title:'Arquivos',icon:'📁',w:760,h:520},
    notepad:{title:'Bloco de notas',icon:'📝',w:650,h:480},
    tasks:{title:'Tarefas',icon:'✅',w:560,h:460},
    calculator:{title:'Calculadora',icon:'🧮',w:340,h:470},
    terminal:{title:'Terminal',icon:'⌨️',w:600,h:400},
    settings:{title:'Configurações',icon:'⚙️',w:650,h:500},
    about:{title:'Sobre o Doos',icon:'ℹ️',w:480,h:340}
  };
  const dbPromise = new Promise((resolve,reject)=>{
    if(!('indexedDB' in window)){ resolve(null); return; }
    const req=indexedDB.open('doos-os',1);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains('files')) db.createObjectStore('files',{keyPath:'id'});
      if(!db.objectStoreNames.contains('tasks')) db.createObjectStore('tasks',{keyPath:'id'});
      if(!db.objectStoreNames.contains('meta')) db.createObjectStore('meta',{keyPath:'key'});
    };
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
  async function store(name, mode, fn){
    const db=await dbPromise; if(!db) throw Error('IndexedDB não está disponível neste navegador.');
    return new Promise((resolve,reject)=>{const tx=db.transaction(name,mode), req=fn(tx.objectStore(name)); tx.oncomplete=()=>resolve(req?.result); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error);});
  }
  const all=(name)=>store(name,'readonly',s=>s.getAll());
  const put=(name,value)=>store(name,'readwrite',s=>s.put(value));
  const del=(name,id)=>store(name,'readwrite',s=>s.delete(id));
  const uid=()=>crypto.randomUUID?.()||String(Date.now()+Math.random());
  const escapeHTML=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function notify(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(notify.t);notify.t=setTimeout(()=>el.classList.remove('show'),2600);}
  function applyTheme(){document.documentElement.dataset.theme=state.settings.theme;}
  function boot(){
    applyTheme(); $('#login-name').value=state.user;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduce) document.body.classList.add('reduce-motion');
    setTimeout(()=>{$('#boot').hidden=true;$('#login').hidden=false;},350);
    $('#login-form').addEventListener('submit',e=>{e.preventDefault();state.user=$('#login-name').value.trim()||'Usuário';localStorage.setItem('doos_user',state.user);$('#welcome-user').textContent=state.user;$('#login').hidden=true;$('#desktop').hidden=false;startClock();});
    $('#start-button').addEventListener('click',()=>$('#start-menu').classList.toggle('hidden'));
    $('#start-search').addEventListener('input',e=>{$$('.start-app').forEach(a=>a.hidden=!a.textContent.toLowerCase().includes(e.target.value.toLowerCase()));});
    $$('.start-app,[data-open-app]').forEach(el=>el.addEventListener('click',()=>{openApp(el.dataset.app);$('#start-menu').classList.add('hidden');}));
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('#start-menu')&&!e.target.closest('#start-button'))$('#start-menu').classList.add('hidden');});
    $('#power-button').addEventListener('click',()=>{if(confirm('Voltar à tela de entrada?')){closeAll();$('#desktop').hidden=true;$('#login').hidden=false;}});
    $('#desktop').addEventListener('click',e=>{const icon=e.target.closest('[data-open-app]');if(icon)openApp(icon.dataset.openApp);});
    $('#window-layer').addEventListener('pointerdown',e=>{const win=e.target.closest('.window');if(win)focus(win.dataset.id);});
    $('#window-layer').addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const w=b.closest('.window');if(!w)return;const id=w.dataset.id;({close:()=>closeWindow(id),min:()=>minimize(id),max:()=>maximize(id)}[b.dataset.action]||(()=>{}))();});
    $('#window-layer').addEventListener('pointerdown',dragStart);
    $('#task-list').addEventListener('click',e=>{const b=e.target.closest('[data-window-id]');if(b){const w=state.windows.get(b.dataset.windowId);if(w){w.el.hidden=false;focus(b.dataset.windowId);}}});
    $('#desktop-search').addEventListener('keydown',e=>{if(e.key==='Enter'){openApp('explorer');$('#start-menu').classList.remove('hidden');$('#start-search').value=e.target.value;$('#start-search').dispatchEvent(new Event('input'));}});
    dbPromise.then(async db=>{state.db=db;if(db){await seedFiles();$('#storage-status').textContent='IndexedDB disponível';}else $('#storage-status').textContent='Armazenamento indisponível';}).catch(()=>notify('Não foi possível iniciar o armazenamento local.'));
    if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
  function startClock(){const tick=()=>{$('#clock').textContent=new Date().toLocaleString('pt-BR',{weekday:'short',hour:'2-digit',minute:'2-digit'});};tick();setInterval(tick,30000);}
  async function seedFiles(){const files=await all('files');if(files.length)return;for(const f of [{id:'folder-docs',name:'Documentos',type:'folder',parent:'root',updated:Date.now()},{id:'folder-pics',name:'Imagens',type:'folder',parent:'root',updated:Date.now()},{id:'welcome',name:'LEIA-ME.txt',type:'file',mime:'text/plain',content:'Bem-vindo ao Doos OS 2.0!\\n\\nEste é um desktop web leve. Seus arquivos ficam neste navegador. Faça backups regularmente.',parent:'root',updated:Date.now()}])await put('files',f);}
  function openApp(name, opts={}){
    if(!apps[name])return notify('Aplicativo não encontrado.');
    const existing=[...state.windows.values()].find(w=>w.app===name&&!w.closed);
    if(existing&&!opts.newInstance){existing.el.hidden=false;focus(existing.id);return;}
    const id='w'+(++state.seq),meta=apps[name],el=document.createElement('section');
    el.className='window';el.dataset.id=id;el.dataset.app=name;el.style.width=Math.min(meta.w,innerWidth-24)+'px';el.style.height=Math.min(meta.h,innerHeight-90)+'px';
    el.style.left=Math.max(8,Math.round((innerWidth-meta.w)/2)+(state.seq%5)*18)+'px';el.style.top=Math.max(8,Math.round((innerHeight-meta.h-48)/2)+(state.seq%5)*14)+'px';
    el.innerHTML='<header class="window-titlebar"><span>'+meta.icon+' '+meta.title+'</span><nav><button data-action="min" aria-label="Minimizar">−</button><button data-action="max" aria-label="Maximizar">□</button><button data-action="close" aria-label="Fechar">×</button></nav></header><main class="window-body"></main>';
    $('#window-layer').append(el);state.windows.set(id,{id,app:name,el,closed:false,cleanup:null});addTask(id,meta);focus(id);renderApp(name,$('.window-body',el),id,opts);return id;
  }
  function addTask(id,meta){const b=document.createElement('button');b.className='task-button';b.dataset.windowId=id;b.textContent=meta.icon+' '+meta.title;$('#task-list').append(b);}
  function focus(id){const w=state.windows.get(id);if(!w)return;state.active=id;w.el.hidden=false;w.el.style.zIndex=++state.z;$$('.task-button').forEach(b=>b.classList.toggle('active',b.dataset.windowId===id));}
  function closeWindow(id){const w=state.windows.get(id);if(!w)return;w.cleanup?.();w.el.remove();state.windows.delete(id);$('[data-window-id="'+id+'"]')?.remove();}
  function closeAll(){[...state.windows.keys()].forEach(closeWindow);}
  function minimize(id){const w=state.windows.get(id);if(w)w.el.hidden=true;$$('.task-button').forEach(b=>b.classList.toggle('active',false));}
  function maximize(id){const w=state.windows.get(id);if(!w)return;if(!w.el.classList.contains('maximized')){w.prev={left:w.el.style.left,top:w.el.style.top,width:w.el.style.width,height:w.el.style.height};w.el.classList.add('maximized');}else{w.el.classList.remove('maximized');Object.assign(w.el.style,w.prev||{});}}
  function dragStart(e){const bar=e.target.closest('.window-titlebar');if(!bar||e.target.closest('button'))return;const el=bar.closest('.window');if(el.classList.contains('maximized'))return;const id=el.dataset.id;focus(id);const x=e.clientX,y=e.clientY,l=el.offsetLeft,t=el.offsetTop;bar.setPointerCapture?.(e.pointerId);const move=ev=>{el.style.left=Math.max(0,Math.min(innerWidth-el.offsetWidth,l+ev.clientX-x))+'px';el.style.top=Math.max(0,Math.min(innerHeight-65,t+ev.clientY-y))+'px';};const stop=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',stop);bar.removeEventListener('pointercancel',stop);};bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',stop);bar.addEventListener('pointercancel',stop);}
  function renderApp(name,root,id,opts){
    if(name==='explorer')return explorer(root);
    if(name==='notepad')return notepad(root,opts.fileId);
    if(name==='tasks')return tasks(root);
    if(name==='calculator')return calculator(root);
    if(name==='terminal')return terminal(root);
    if(name==='settings')return settings(root);
    if(name==='about')return about(root);
  }
  async function explorer(root){
    let parent='root';root.innerHTML='<div class="toolbar"><button id="up">↑ Voltar</button><button id="new-folder">＋ Pasta</button><button id="new-file">＋ Texto</button><label class="button">Importar<input id="file-import" type="file" hidden multiple></label><button id="export-backup">Backup</button></div><div class="breadcrumb" id="crumb">Este computador</div><div class="file-grid" id="file-grid"></div>';
    const grid=$('#file-grid',root);
    async function draw(){const items=(await all('files')).filter(f=>f.parent===parent).sort((a,b)=>a.type===b.type?a.name.localeCompare(b.name):a.type==='folder'?-1:1);$('#crumb',root).textContent=parent==='root'?'Este computador':(await all('files')).find(f=>f.id===parent)?.name||'Pasta';grid.replaceChildren();for(const f of items){const b=document.createElement('button');b.className='file-card';b.innerHTML='<span>'+(f.type==='folder'?'📁':'📄')+'</span><strong>'+escapeHTML(f.name)+'</strong><small>'+ (f.type==='folder'?'Pasta':'Arquivo')+'</small>';b.addEventListener('dblclick',()=>{if(f.type==='folder'){parent=f.id;draw();}else if(f.mime?.startsWith('text/')||f.name.endsWith('.txt'))openApp('notepad',{newInstance:true,fileId:f.id});else downloadFile(f);});b.addEventListener('contextmenu',e=>{e.preventDefault();const action=prompt('Digite: renomear ou excluir');if(action==='excluir'){del('files',f.id).then(draw);}else if(action==='renomear'){const n=prompt('Novo nome',f.name);if(n)put('files',{...f,name:n,updated:Date.now()}).then(draw);}});grid.append(b);}}
    $('#up',root).onclick=()=>{parent='root';draw();};$('#new-folder',root).onclick=async()=>{const name=prompt('Nome da pasta');if(name?.trim()){await put('files',{id:uid(),name:name.trim(),type:'folder',parent,updated:Date.now()});draw();}};
    $('#new-file',root).onclick=async()=>{const name=prompt('Nome do arquivo','Novo documento.txt');if(name?.trim()){const f={id:uid(),name:name.trim(),type:'file',mime:'text/plain',content:'',parent,updated:Date.now()};await put('files',f);draw();openApp('notepad',{newInstance:true,fileId:f.id});}};
    $('#file-import',root).onchange=async e=>{for(const file of e.target.files){if(file.size>5*1024*1024){notify(file.name+' excede 5 MB.');continue;}const content=file.type.startsWith('text/')||/\.(txt|csv|json|md)$/i.test(file.name)?await file.text():null;await put('files',{id:uid(),name:file.name,type:'file',mime:file.type||'application/octet-stream',content,parent,blob:content===null?file:null,updated:Date.now()});}draw();};
    $('#export-backup',root).onclick=backup;await draw();
  }
  async function downloadFile(f){const blob=f.blob||new Blob([f.content||''],{type:f.mime||'application/octet-stream'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  async function notepad(root,fileId){
    let file=fileId?(await all('files')).find(f=>f.id===fileId):null;
    root.innerHTML='<div class="toolbar"><input id="note-name" aria-label="Nome do arquivo" value="'+escapeHTML(file?.name||'Anotações.txt')+'"><button id="save-note">Salvar</button><button id="download-note">Baixar .txt</button><span id="save-state">Salvo localmente</span></div><textarea class="editor" id="note-text" spellcheck="true" placeholder="Escreva aqui..."></textarea>';
    const text=$('#note-text',root);text.value=file?.content||'';
    let timer;const save=async()=>{const name=$('#note-name',root).value.trim()||'Anotações.txt';if(!file)file={id:uid(),name,type:'file',mime:'text/plain',parent:'root'};file={...file,name,content:text.value,type:'file',mime:'text/plain',updated:Date.now()};await put('files',file);$('#save-state',root).textContent='Salvo';};
    text.addEventListener('input',()=>{$('#save-state',root).textContent='Salvando…';clearTimeout(timer);timer=setTimeout(save,450);});
    $('#save-note',root).onclick=save;$('#download-note',root).onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text.value],{type:'text/plain'}));a.download=$('#note-name',root).value||'Anotações.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
  }
  async function tasks(root){
    root.innerHTML='<form class="toolbar" id="task-form"><input id="task-input" placeholder="Nova tarefa…" required><button>Adicionar</button></form><div class="task-summary" id="task-summary"></div><ul class="task-list" id="tasks-list"></ul>';
    async function draw(){const list=await all('tasks');$('#task-summary',root).textContent=list.filter(t=>!t.done).length+' pendente(s) • '+list.filter(t=>t.done).length+' concluída(s)';const ul=$('#tasks-list',root);ul.replaceChildren();list.sort((a,b)=>b.created-a.created).forEach(t=>{const li=document.createElement('li');li.innerHTML='<label><input type="checkbox" '+(t.done?'checked':'')+'> <span>'+escapeHTML(t.text)+'</span></label><button aria-label="Excluir">Excluir</button>';li.querySelector('input').onchange=async e=>{await put('tasks',{...t,done:e.target.checked});draw();};li.querySelector('button').onclick=async()=>{await del('tasks',t.id);draw();};ul.append(li);});}
    $('#task-form',root).onsubmit=async e=>{e.preventDefault();const input=$('#task-input',root);await put('tasks',{id:uid(),text:input.value.trim(),done:false,created:Date.now()});input.value='';draw();};await draw();
  }
  function calculator(root){
    root.innerHTML='<input class="calc-screen" id="calc-screen" value="0" readonly aria-label="Resultado"><div class="calc-grid">'+['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','C','+','⌫','(',')','='].map(x=>'<button data-key="'+x+'">'+x+'</button>').join('')+'</div><p class="muted">Cálculo local • sem execução de código</p>';
    let expr='';const screen=$('#calc-screen',root);root.addEventListener('click',e=>{const b=e.target.closest('[data-key]');if(!b)return;const k=b.dataset.key;if(k==='C')expr='';else if(k==='⌫')expr=expr.slice(0,-1);else if(k==='='){try{const normalized=expr.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');if(!/^[0-9+*/().\\s-]+$/.test(normalized)||!normalized.trim())throw Error();const result=Function('"use strict";return ('+normalized+')')();if(!Number.isFinite(result))throw Error();expr=String(Number(result.toFixed(10)));}catch{expr='Erro';}}else expr+=k;screen.value=expr||'0';});
  }
  function terminal(root){
    root.innerHTML='<div class="terminal-output" id="term-out">Doos OS 2.0 — Terminal interno\\nDigite help para ver os comandos.\\n</div><form id="term-form" class="terminal-form"><span>doos $</span><input id="term-input" autocomplete="off" spellcheck="false"></form>';
    const out=$('#term-out',root),input=$('#term-input',root);const write=s=>{out.textContent+=s+'\\n';out.scrollTop=out.scrollHeight;};
    $('#term-form',root).onsubmit=async e=>{e.preventDefault();const raw=input.value.trim();input.value='';write('doos $ '+raw);const [cmd,...args]=raw.split(' ');if(cmd==='help')write('help, date, whoami, clear, ls, mkdir NOME, touch NOME, cat NOME');else if(cmd==='date')write(new Date().toLocaleString('pt-BR'));else if(cmd==='whoami')write(state.user);else if(cmd==='clear')out.textContent='';else if(cmd==='ls')write((await all('files')).map(f=>f.name).join('   ')||'(vazio)');else if(cmd==='mkdir'&&args.length)await put('files',{id:uid(),name:args.join(' '),type:'folder',parent:'root',updated:Date.now()});else if(cmd==='touch'&&args.length)await put('files',{id:uid(),name:args.join(' '),type:'file',mime:'text/plain',content:'',parent:'root',updated:Date.now()});else if(cmd==='cat'&&args.length){const f=(await all('files')).find(x=>x.name===args.join(' '));write(f?.content??'Arquivo não encontrado ou não textual.');}else if(raw)write('Comando desconhecido. Digite help.');};input.focus();
  }
  function settings(root){
    root.innerHTML='<h2>Preferências</h2><section class="settings-card"><h3>Aparência</h3><label>Tema <select id="theme"><option value="dark">Escuro</option><option value="light">Claro</option></select></label><p class="muted">O tema é aplicado sem recarregar o sistema.</p></section><section class="settings-card"><h3>Armazenamento</h3><p id="storage-status">Verificando…</p><button id="backup">Exportar backup</button><label class="button">Restaurar backup<input id="restore" type="file" accept="application/json" hidden></label></section><section class="settings-card"><h3>Desempenho</h3><p>Sem bibliotecas externas, animações reduzidas e carregamento de aplicativos sob demanda.</p><p class="muted">Navegador: '+escapeHTML(navigator.userAgentData?.platform||navigator.platform||'não identificado')+'</p></section><section class="settings-card"><h3>Privacidade</h3><p>Seus dados ficam neste navegador. O perfil de entrada não é autenticação segura.</p><button class="danger" id="clear-data">Apagar todos os dados locais</button></section>';
    $('#theme',root).value=state.settings.theme;$('#theme',root).onchange=e=>{state.settings.theme=e.target.value;localStorage.setItem('doos_theme',e.target.value);applyTheme();};
    $('#backup',root).onclick=backup;$('#restore',root).onchange=restoreBackup;$('#clear-data',root).onclick=async()=>{if(confirm('Apagar arquivos e tarefas locais? Esta ação não pode ser desfeita. Exporte um backup antes.')){for(const f of await all('files'))await del('files',f.id);for(const t of await all('tasks'))await del('tasks',t.id);await seedFiles();notify('Arquivos e tarefas apagados.');}};
  }
  function about(root){root.innerHTML='<div class="about"><div class="about-logo">DOOS</div><h2>Doos OS 2.0</h2><p>Desktop web leve, feito com HTML, CSS e JavaScript puro.</p><p>Aplicativos locais • IndexedDB • PWA • Sem dependências externas</p><p class="muted">Não substitui um sistema operacional nativo e não executa programas .exe.</p></div>';}
  async function backup(){const data={format:'doos-backup',version:2,created:new Date().toISOString(),files:await all('files'),tasks:await all('tasks')};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='doos-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('Backup exportado.');}
  async function restoreBackup(e){const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(data.format!=='doos-backup'||!Array.isArray(data.files)||!Array.isArray(data.tasks))throw Error('Formato inválido');if(!confirm('Restaurar este backup? Os arquivos e tarefas atuais serão substituídos.'))return;for(const f of await all('files'))await del('files',f.id);for(const t of await all('tasks'))await del('tasks',t.id);for(const f of data.files)await put('files',f);for(const t of data.tasks)await put('tasks',t);notify('Backup restaurado.');}catch(err){notify('Não foi possível restaurar: '+err.message);}e.target.value='';}
  document.addEventListener('DOMContentLoaded',boot);
})();