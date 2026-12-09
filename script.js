/* Doos OS 2.0 — lightweight browser desktop. No framework or external runtime. */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const state = { windows:new Map(), z:20, seq:0, active:null, db:null, user:localStorage.getItem('doos_user')||'Usuário', supabase:null, session:null, authMode:'login', settings:{theme:localStorage.getItem('doos_theme')||'dark'} };
  let doosActiveMediaAudio=null,doosMediaActionReady=false,doosActiveMediaNext=()=>{},doosActiveMediaPrevious=()=>{};
  function bindDoosMediaSession(audio,meta,next=()=>{},previous=()=>{},details={}){
    if(!window.Capacitor?.isNativePlatform?.()||!window.DoosNative?.MediaSession)return;
    const media=window.DoosNative.MediaSession;
    const update=async(playbackState)=>{try{await media.setMetadata({title:meta(),artist:details.artist||'Doos OS',album:details.album||'Doos Sound',artwork:[{src:'https://andermuchael-glitch.github.io/Doos/icons/doos-player.png',sizes:'512x512',type:'image/png'}]});await media.setPlaybackState({playbackState});}catch(e){console.warn('Doos media session:',e);}};
    audio.addEventListener('play',()=>{doosActiveMediaAudio=audio;doosActiveMediaNext=next;doosActiveMediaPrevious=previous;update('playing');registerDoosMediaActions(media);});
    audio.addEventListener('pause',()=>{if(doosActiveMediaAudio===audio)update('paused');});
    audio.addEventListener('timeupdate',()=>{if(doosActiveMediaAudio===audio&&Number.isFinite(audio.duration)&&audio.duration>0)media.setPositionState({duration:audio.duration,position:audio.currentTime,playbackRate:1}).catch(()=>{});});
    audio.addEventListener('ended',()=>{if(doosActiveMediaAudio===audio)update('paused');});
  }
  function registerDoosMediaActions(media){
    if(doosMediaActionReady)return;doosMediaActionReady=true;
    media.setActionHandler({action:'play'},()=>doosActiveMediaAudio?.play().catch(()=>{})).catch(()=>{});
    media.setActionHandler({action:'pause'},()=>doosActiveMediaAudio?.pause()).catch(()=>{});
    media.setActionHandler({action:'stop'},()=>{if(doosActiveMediaAudio){doosActiveMediaAudio.pause();doosActiveMediaAudio.removeAttribute('src');doosActiveMediaAudio.load();}}).catch(()=>{});
    media.setActionHandler({action:'nexttrack'},()=>doosActiveMediaNext()).catch(()=>{});
    media.setActionHandler({action:'previoustrack'},()=>doosActiveMediaPrevious()).catch(()=>{});
  }
  function clearDoosMediaSession(audio){
    if(doosActiveMediaAudio!==audio)return;doosActiveMediaAudio=null;doosActiveMediaNext=()=>{};doosActiveMediaPrevious=()=>{};
    const media=window.DoosNative?.MediaSession;if(media)media.setPlaybackState({playbackState:'none'}).catch(()=>{});
  }
  const apps = {
    explorer:{title:'Arquivos',icon:'📁',w:760,h:520},
    notepad:{title:'Bloco de notas',icon:'📝',w:650,h:480},
    tasks:{title:'Tarefas',icon:'✅',w:560,h:460},
    calculator:{title:'Calculadora',icon:'🧮',w:340,h:470},
    terminal:{title:'Doos Shell',icon:'⌨️',w:680,h:460},
    dooslinux:{title:'Doos Linux',icon:'🐧',w:1040,h:720},
    settings:{title:'Configurações',icon:'⚙️',w:650,h:500},
    about:{title:'Sobre o Doos',icon:'ℹ️',w:480,h:340},
    calendar:{title:'Calendário',icon:'📅',w:720,h:560},
    contacts:{title:'Contatos',icon:'👥',w:620,h:540},
    vault:{title:'Cofre seguro',icon:'🔐',w:650,h:560},
    gallery:{title:'Galeria',icon:'🖼️',w:820,h:600},
    music:{title:'Música',icon:'🎧',w:620,h:500},
    radio:{title:'Rádio',icon:'📻',w:760,h:600},
    bible:{title:'Bíblia',icon:'📖',w:900,h:680},
    notifications:{title:'Notificações',icon:'🔔',w:560,h:500},
    doosai:{title:'Doos AI',icon:'✦',w:760,h:620},

    processes:{title:'Processos',icon:'📊',w:620,h:460},
    downloads:{title:'Downloads',icon:'⬇️',w:620,h:440},
    spreadsheet:{title:'Planilhas',icon:'📈',w:780,h:560},
    pdf:{title:'Leitor PDF',icon:'📕',w:820,h:600},
    zip:{title:'Compactador ZIP',icon:'🗜️',w:620,h:480},
    diagnostics:{title:'Diagnóstico',icon:'🩺',w:620,h:500},
    appstore:{title:'Central de apps',icon:'🧩',w:620,h:500},
    games:{title:'Doos Arcade',icon:'🎮',w:820,h:640},
    browser:{title:'Doos Browser',icon:'🌐',w:980,h:680},
    office:{title:'Doos Office',icon:'🗂️',w:820,h:600},
    'office-doc':{title:'Editor de documentos',icon:'📝',w:900,h:680},
    'office-slides':{title:'Apresentações',icon:'📽️',w:900,h:680},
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
  let cloudSyncTimer=null, cloudSyncRunning=false, cloudSyncAgain=false, restoringCloud=false;
  const all=(name)=>store(name,'readonly',s=>s.getAll());
  const put=async(name,value)=>{
    const saved=value&&typeof value==='object'&&!Array.isArray(value)?{...value,updated:Date.now()}:value;
    const result=await store(name,'readwrite',s=>s.put(saved));
    if(!restoringCloud) scheduleCloudSync();
    return result;
  };
  const del=async(name,id)=>{
    const previous=(await store(name,'readonly',s=>s.get(id)));
    const result=await store(name,'readwrite',s=>s.delete(id));
    if(!restoringCloud&&previous) scheduleCloudTombstone(name,previous);
    return result;
  };
  const uid=()=>crypto.randomUUID?.()||String(Date.now()+Math.random());
  const escapeHTML=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function notify(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(notify.t);notify.t=setTimeout(()=>el.classList.remove('show'),2600);}
  function applyTheme(){document.documentElement.dataset.theme=state.settings.theme;}
  async function boot(){
    applyTheme(); $('#login-name').value=state.user;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduce) document.body.classList.add('reduce-motion');
    const setBootStage=(message)=>{const el=$('#boot-status');if(el)el.textContent=message;};
    setBootStage('Preparando seu ambiente…');
    let bootFallbackTimer=setTimeout(()=>{
      if(!$('#boot').hidden){
        $('#boot').hidden=true;
        $('#desktop').hidden=true;
        $('#login').hidden=false;
        $('#auth-status').textContent='A inicialização demorou mais que o esperado. Confira a conexão e entre novamente.';
      }
    },10000);
    const finishBoot=()=>{clearTimeout(bootFallbackTimer);bootFallbackTimer=null;};
    const showLogin=(message)=>{
      finishBoot();
      $('#boot').hidden=true;
      $('#desktop').hidden=true;
      $('#login').hidden=false;
      if(message) $('#auth-status').textContent=message;
    };
    if(!Storage.prototype.__doosOriginalSetItem){
      Storage.prototype.__doosOriginalSetItem=Storage.prototype.setItem;
      const nativeSet=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        nativeSet.call(this,key,value);
        if(this===window.localStorage&&!String(key).startsWith('sb-')&&!String(key).includes('auth-token')&&key!=='__doos_cloud_state_updated'){
          nativeSet.call(this,'__doos_cloud_state_updated',String(Date.now()));
          scheduleCloudSync();
        }
      };
      const nativeRemove=Storage.prototype.removeItem;
      Storage.prototype.removeItem=function(key){
        nativeRemove.call(this,key);
        if(this===window.localStorage&&!String(key).startsWith('sb-')&&!String(key).includes('auth-token')&&key!=='__doos_cloud_state_updated'){
          nativeSet.call(this,'__doos_cloud_state_updated',String(Date.now()));
          scheduleCloudSync();
        }
      };
    }
    setBootStage('Conectando os serviços do Doos…');
    if(!window.supabase?.createClient){
      await new Promise(resolve=>{const started=Date.now();const timer=setInterval(()=>{if(window.supabase?.createClient||Date.now()-started>5000){clearInterval(timer);resolve();}},100);});
    }
    setBootStage('Verificando sua sessão com segurança…');
    const cfg=window.DOOS_SUPABASE_CONFIG;
    if(window.supabase?.createClient&&cfg?.url&&cfg?.anonKey){
      try{
        state.supabase=window.supabase.createClient(cfg.url,cfg.anonKey,{
          auth:{
            persistSession:true,
            autoRefreshToken:true,
            detectSessionInUrl:true,
            // O WebView Android mantém localStorage entre inicializações; usar o storage
            // padrão evita travamentos do login por adaptadores nativos assíncronos.
            storage:window.localStorage,
            storageKey:'sb-kfswzojecivrlmqonexo-auth-token'
          }
        });
        let authReady=false;
        let initialAuthEventReceived=false;
        const authInitTimer=setTimeout(()=>{
          if(!initialAuthEventReceived){
            authReady=true;
            showLogin('A sessão anterior não respondeu. Entre novamente.');
          }
        },6500);
        state.supabase.auth.onAuthStateChange((event,session)=>{
          state.session=session;
          if(event==='INITIAL_SESSION'){
            initialAuthEventReceived=true;
            authReady=true;
            clearTimeout(authInitTimer);
            if(session){
              setTimeout(()=>enterDesktop(session.user),0);
            }else{
              setTimeout(()=>showLogin('Entre com sua conta Doos.'),0);
            }
            return;
          }
          if(session){
            if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED'){
              setTimeout(()=>enterDesktop(session.user),0);
            }
          }else if(authReady&&event==='SIGNED_OUT'){
            setTimeout(()=>showLogin('Sessão encerrada. Entre novamente quando quiser.'),0);
          }
        });
        // Não chamar getSession() aqui: em alguns WebViews a operação pode ficar
        // aguardando o lock interno do Supabase e bloquear o login subsequente.
        // O evento INITIAL_SESSION já entrega a sessão restaurada.
      }catch(err){
        console.error('Falha ao restaurar sessão Doos:',err);
        showLogin('Não foi possível restaurar sua sessão. Verifique a conexão e entre novamente.');
      }
    }else{
      showLogin('Serviço de autenticação indisponível. Verifique a conexão.');
    }
    $('#auth-mode-toggle').addEventListener('click',()=>{state.authMode=state.authMode==='login'?'signup':'login';const signup=state.authMode==='signup';$('#auth-mode-toggle').textContent=signup?'Já tenho conta':'Criar conta';$('#login-form button.primary').textContent=signup?'Criar minha conta':'Entrar no sistema';$('#login-name-wrap').hidden=!signup;$('#login-name').required=signup;$('#login-password').autocomplete=signup?'new-password':'current-password';$('#auth-reset').hidden=signup;$('#auth-status').textContent=signup?'Crie sua conta para sincronizar seus dados.':'Entre com sua conta Doos.';});
    $('#auth-reset').addEventListener('click',async()=>{const email=$('#login-email').value.trim();if(!email){$('#auth-status').textContent='Informe seu e-mail para receber o link de recuperação.';$('#login-email').focus();return;}if(!state.supabase){$('#auth-status').textContent='Serviço de autenticação indisponível.';return;}const b=$('#auth-reset');b.disabled=true;$('#auth-status').textContent='Enviando link de recuperação…';try{const {error}=await state.supabase.auth.resetPasswordForEmail(email,{redirectTo:location.href.split('#')[0]});if(error)throw error;$('#auth-status').textContent='Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.';}catch(err){$('#auth-status').textContent=err.message||'Não foi possível enviar o link.';}finally{b.disabled=false;}});
    $('#login-form').addEventListener('submit',async e=>{
      e.preventDefault();
      if(!state.supabase){$('#auth-status').textContent='Não foi possível conectar ao Supabase. Verifique sua internet.';return;}
      const email=$('#login-email').value.trim(),password=$('#login-password').value,name=$('#login-name').value.trim()||email.split('@')[0];
      const submit=$('#login-form button.primary');submit.disabled=true;submit.textContent='Conectando…';$('#auth-status').textContent='Autenticando com segurança…';
      try{
        let result;
        if(state.authMode==='signup')result=await state.supabase.auth.signUp({email,password,options:{data:{display_name:name}}});
        else {
          const loginRequest=state.supabase.auth.signInWithPassword({email,password});
          result=await Promise.race([
            loginRequest,
            new Promise((_,reject)=>setTimeout(()=>reject(new Error('A conexão com o serviço de login demorou demais. Verifique a internet e tente novamente.')),20000))
          ]);
        }
        if(result.error)throw result.error;
        if(state.authMode==='signup'&&!result.data.session){$('#auth-status').textContent='Conta criada! Confira seu e-mail para confirmar o cadastro e depois entre.';}
        else if(result.data.session){state.session=result.data.session;enterDesktop(result.data.user);}
      }catch(err){$('#auth-status').textContent=err.message||'Falha na autenticação.';}
      finally{submit.disabled=false;submit.textContent=state.authMode==='login'?'Entrar no sistema':'Criar minha conta';}
    });
    $('#start-button').addEventListener('click',()=>$('#start-menu').classList.toggle('hidden'));
    $('#notifications-button')?.addEventListener('click',()=>openApp('notifications'));
    $('#doos-ai-button')?.addEventListener('click',()=>openApp('doosai'));
    $('#start-search').addEventListener('input',e=>{$$('.start-app').forEach(a=>a.hidden=!a.textContent.toLowerCase().includes(e.target.value.toLowerCase()));});
    $$('.start-app,[data-open-app]').forEach(el=>el.addEventListener('click',()=>{const appName=el.dataset.app||el.dataset.openApp;if(appName)openApp(appName);$('#start-menu').classList.add('hidden');}));
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('#start-menu')&&!e.target.closest('#start-button'))$('#start-menu').classList.add('hidden');});
    $('#power-button').addEventListener('click',async()=>{if(!confirm('Sair da sua conta Doos neste dispositivo?'))return;try{if(state.supabase)await state.supabase.auth.signOut();}catch(err){notify('Não foi possível encerrar a sessão: '+err.message);return;}state.session=null;closeAll();$('#desktop').hidden=true;$('#login').hidden=false;$('#auth-status').textContent='Sessão encerrada. Entre novamente quando quiser.';});
    $('#desktop').addEventListener('click',e=>{const icon=e.target.closest('[data-open-app]');if(icon)openApp(icon.dataset.openApp);});
    $('#window-layer').addEventListener('pointerdown',e=>{const win=e.target.closest('.window');if(win)focus(win.dataset.id);});
    $('#window-layer').addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const w=b.closest('.window');if(!w)return;const id=w.dataset.id;({close:()=>closeWindow(id),min:()=>minimize(id),max:()=>maximize(id)}[b.dataset.action]||(()=>{}))();});
    $('#window-layer').addEventListener('pointerdown',dragStart);
    $('#task-list').addEventListener('click',e=>{const b=e.target.closest('[data-window-id]');if(b){const w=state.windows.get(b.dataset.windowId);if(w){w.el.hidden=false;focus(b.dataset.windowId);}}});
    $('#desktop-search').addEventListener('keydown',e=>{if(e.key==='Enter'){openApp('explorer');$('#start-menu').classList.remove('hidden');$('#start-search').value=e.target.value;$('#start-search').dispatchEvent(new Event('input'));}});
    dbPromise.then(async db=>{state.db=db;if(db){await seedFiles();$('#storage-status').textContent='IndexedDB disponível';}else $('#storage-status').textContent='Armazenamento indisponível';}).catch(()=>notify('Não foi possível iniciar o armazenamento local.'));
    if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
  function enterDesktop(user){
    if(state.desktopUserId===user.id&&!$('#desktop').hidden)return;
    state.desktopUserId=user.id;
    state.user=user.user_metadata?.display_name||user.email||'Usuário';
    localStorage.setItem('doos_user',state.user);
    $('#welcome-user').textContent=state.user;
    $('#login').hidden=true;$('#desktop').hidden=false;
    const status=$('.taskbar-right span');if(status)status.textContent='● Nuvem conectada';
    startClock();
    initDesktopWidgets();
    startCloudSync();
  }
  function startClock(){const tick=()=>{$('#clock').textContent=new Date().toLocaleString('pt-BR',{weekday:'short',hour:'2-digit',minute:'2-digit'});};tick();setInterval(tick,30000);}
  async function seedFiles(){const files=await all('files');if(files.length)return;for(const f of [{id:'folder-docs',name:'Documentos',type:'folder',parent:'root',updated:Date.now()},{id:'folder-pics',name:'Imagens',type:'folder',parent:'root',updated:Date.now()},{id:'welcome',name:'LEIA-ME.txt',type:'file',mime:'text/plain',content:'Bem-vindo ao Doos OS 2.0!\\n\\nEste é um desktop web leve. Seus arquivos ficam neste navegador. Faça backups regularmente.',parent:'root',updated:Date.now()}])await put('files',f);}
  function openApp(name, opts={}){
    // Prepara aplicativos marcados para carregamento sob demanda sem bloquear a interface.
    if(window.DoosLazyReady && window.DoosLazy?.isLazy(name) && !window.DoosLazy.isLoaded(name)){
      window.DoosLazy.ensureAppLoaded(name).then(()=>openApp(name,opts)).catch(err=>{
        console.warn('[Doos OS] Falha no carregamento sob demanda:',name,err);
        notify('Não foi possível preparar este aplicativo. Tente novamente.');
      });
      return;
    }
    if(!apps[name]){console.warn('[Doos OS] Identificador de aplicativo inválido:',name);return notify('Não foi possível identificar este aplicativo. Atualize o Doos e tente novamente.');}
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

  function doosLinuxApp(root){
    root.innerHTML = `
      <section class="doos-linux-panel">
        <header class="doos-linux-heading">
          <div><span class="doos-linux-penguin">🐧</span><div><h2>Doos Linux</h2><p>Ambiente Linux dentro do Doos OS</p></div></div>
          <span class="doos-linux-status">Infraestrutura não conectada</span>
        </header>
        <div class="doos-linux-notice">
          <strong>Preparação concluída; máquina ainda não provisionada.</strong>
          <p>Esta janela é a central de acesso. Ela não simula um terminal nem afirma que existe uma VM ativa. Para conectar um desktop Linux real, falta provisionar a máquina e configurar um gateway seguro.</p>
        </div>
        <div class="doos-linux-grid">
          <article><span>01</span><h3>Linux no navegador</h3><p>Execução local via WebAssembly. Gratuito para testes, mas as opções atuais têm limitações de arquitetura e não entregam um desktop moderno completo de 64 bits.</p><a href="https://cheerpx.io/docs/overview" target="_blank" rel="noopener">Documentação CheerpX ↗</a></article>
          <article><span>02</span><h3>Servidor gratuito</h3><p>Oracle Cloud Always Free oferece recursos ARM, sujeitos a capacidade regional e elegibilidade. É um servidor Linux remoto; não garante KVM aninhado para criar outra VM dentro dele.</p><a href="https://www.oracle.com/cloud/free/" target="_blank" rel="noopener">Oracle Cloud Free ↗</a></article>
          <article><span>03</span><h3>Ambiente de desenvolvimento</h3><p>GitHub Codespaces oferece cota mensal gratuita para contas pessoais, mas é um ambiente temporário de desenvolvimento, não uma máquina desktop permanente do Doos.</p><a href="https://docs.github.com/pt/billing/concepts/product-billing/github-codespaces" target="_blank" rel="noopener">Cotas do Codespaces ↗</a></article>
        </div>
        <footer><strong>Próxima etapa necessária</strong><p>Escolher e ativar a infraestrutura. Nenhuma conta de nuvem foi criada e nenhum serviço pago foi contratado. Seus arquivos do Doos e o Supabase não foram alterados.</p></footer>
      </section>`;
    root.querySelectorAll('a[target="_blank"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();window.open(a.href,'_blank','noopener,noreferrer');}));
  }

  function renderApp(name,root,id,opts){
    try {
    if(name==='explorer')return explorer(root);
    if(name==='notepad')return notepad(root,opts.fileId);
    if(name==='tasks')return tasks(root);
    if(name==='calculator')return calculator(root);
    if(name==='terminal')return terminal(root);
    if(name==='dooslinux')return doosLinuxApp(root);
    if(name==='settings')return settings(root);
    if(name==='about')return about(root);
    if(name==='processes')return processes(root);
    if(name==='downloads')return downloads(root);
    if(name==='spreadsheet')return spreadsheet(root,opts.fileId);
    if(name==='pdf')return pdfViewer(root);
    if(name==='zip')return zipTool(root);
    if(name==='diagnostics')return diagnostics(root);
    if(name==='appstore')return appStore(root);
    if(name==='games')return gamesApp(root,id);
    if(name==='browser')return browserApp(root,id);
    if(name==='office')return officeApp(root);
    if(name==='office-doc')return officeDocument(root,opts.fileId);
    if(name==='office-slides')return officeSlides(root,opts.fileId);
    if(name==='calendar')return calendarApp(root);
    if(name==='contacts')return contactsApp(root);
    if(name==='vault')return vaultApp(root);
    if(name==='gallery')return galleryApp(root,id);
    if(name==='music')return musicApp(root,id);
    if(name==='radio')return radioApp(root,id);
    if(name==='bible')return bibleApp(root,id);
    if(name==='notifications')return notificationsApp(root);
    if(name==='doosai')return doosAI(root,id);
    } catch(error) {
      console.error('[Doos OS] Falha ao iniciar aplicativo:',name,error);
      if(root)root.innerHTML='<section style="padding:22px;color:#eaf2ff;font:14px system-ui"><h2 style="margin:0 0 10px">Não foi possível abrir este aplicativo</h2><p style="color:#aebed4">O Doos encontrou um erro ao carregar '+escapeHTML(apps[name]?.title||name)+'.</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#0b1425;padding:12px;border-radius:10px;color:#ffb7b7;font-size:12px">'+escapeHTML(error?.stack||error?.message||String(error))+'</pre><button type="button" onclick="location.reload()" style="padding:10px 14px;border-radius:9px">Recarregar Doos</button></section>';
      notify('Erro ao iniciar '+(apps[name]?.title||name)+'. Detalhes exibidos na janela.');
    }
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
  async function downloadFile(f){const blob=f.blob||new Blob([f.content||''],{type:f.mime||'application/octet-stream'});saveDownload(f.name,blob);}
  async function notepad(root,fileId){
    let file=fileId?(await all('files')).find(f=>f.id===fileId):null;
    root.innerHTML='<div class="toolbar"><input id="note-name" aria-label="Nome do arquivo" value="'+escapeHTML(file?.name||'Anotações.txt')+'"><button id="save-note">Salvar</button><button id="download-note">Baixar .txt</button><span id="save-state">Salvo localmente</span></div><textarea class="editor" id="note-text" spellcheck="true" placeholder="Escreva aqui..."></textarea>';
    const text=$('#note-text',root);text.value=file?.content||'';
    let timer;const save=async()=>{const name=$('#note-name',root).value.trim()||'Anotações.txt';if(!file)file={id:uid(),name,type:'file',mime:'text/plain',parent:'root'};file={...file,name,content:text.value,type:'file',mime:'text/plain',updated:Date.now()};await put('files',file);$('#save-state',root).textContent='Salvo';};
    text.addEventListener('input',()=>{$('#save-state',root).textContent='Salvando…';clearTimeout(timer);timer=setTimeout(save,450);});
    $('#save-note',root).onclick=save;$('#download-note',root).onclick=()=>{saveDownload($('#note-name',root).value||'Anotações.txt',new Blob([text.value],{type:'text/plain'}));};
  }
  async function tasks(root){
    root.innerHTML='<form class="toolbar" id="task-form"><input id="task-input" placeholder="Nova tarefa…" required><button>Adicionar</button></form><div class="task-summary" id="task-summary"></div><ul class="task-list" id="tasks-list"></ul>';
    async function draw(){const list=await all('tasks');$('#task-summary',root).textContent=list.filter(t=>!t.done).length+' pendente(s) • '+list.filter(t=>t.done).length+' concluída(s)';const ul=$('#tasks-list',root);ul.replaceChildren();list.sort((a,b)=>b.created-a.created).forEach(t=>{const li=document.createElement('li');li.innerHTML='<label><input type="checkbox" '+(t.done?'checked':'')+'> <span>'+escapeHTML(t.text)+'</span></label><button aria-label="Excluir">Excluir</button>';li.querySelector('input').onchange=async e=>{await put('tasks',{...t,done:e.target.checked});draw();};li.querySelector('button').onclick=async()=>{await del('tasks',t.id);draw();};ul.append(li);});}
    $('#task-form',root).onsubmit=async e=>{e.preventDefault();const input=$('#task-input',root),taskText=input.value.trim();await put('tasks',{id:uid(),text:taskText,done:false,created:Date.now()});input.value='';draw();notifyCenter('Tarefa adicionada', 'A tarefa "'+taskText+'" foi salva.');};await draw();
  }

  function evaluateMath(source){
    const tokens=source.match(/(?:\d+\.?\d*|\.\d+)|[()+*/-]/g)||[];
    if(tokens.join('')!==source.replace(/\s/g,''))throw Error('Expressão inválida');
    let p=0;
    function factor(){const t=tokens[p++];if(t==='('){const v=expr();if(tokens[p++]!==')')throw Error('Parêntese inválido');return v;}if(t==='-')return -factor();if(t==='+')return factor();const n=Number(t);if(!Number.isFinite(n))throw Error('Número inválido');return n;}
    function term(){let v=factor();while(tokens[p]==='*'||tokens[p]==='/'){const op=tokens[p++],n=factor();v=op==='*'?v*n:v/n;}return v;}
    function expr(){let v=term();while(tokens[p]==='+'||tokens[p]==='-'){const op=tokens[p++],n=term();v=op==='+'?v+n:v-n;}return v;}
    const result=expr();if(p!==tokens.length||!Number.isFinite(result))throw Error('Resultado inválido');return result;
  }

  function calculator(root){
    root.innerHTML='<input class="calc-screen" id="calc-screen" value="0" readonly aria-label="Resultado"><div class="calc-grid">'+['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','C','+','⌫','(',')','='].map(x=>'<button data-key="'+x+'">'+x+'</button>').join('')+'</div><p class="muted">Cálculo local • sem execução de código</p>';
    let expr='';const screen=$('#calc-screen',root);root.addEventListener('click',e=>{const b=e.target.closest('[data-key]');if(!b)return;const k=b.dataset.key;if(k==='C')expr='';else if(k==='⌫')expr=expr.slice(0,-1);else if(k==='='){try{const normalized=expr.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');if(!normalized.trim())throw Error();const result=evaluateMath(normalized);expr=String(Number(result.toFixed(10)));}catch{expr='Erro';}}else expr+=k;screen.value=expr||'0';});
  }
  function terminal(root){
    let cwd='root',history=[],historyIndex=0;
    root.innerHTML='<div class="terminal-shell"><div class="terminal-output" id="term-out" role="log" aria-live="polite"><span class="term-muted">Doos Shell 1.0 — ambiente de comandos web</span>\nDigite <b>help</b> para ver os comandos.\n</div><form id="term-form" class="terminal-form"><span id="term-prompt">doos@web:~$</span><input id="term-input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Comando"></form></div>';
    const out=$('#term-out',root),input=$('#term-input',root),prompt=$('#term-prompt',root);
    const print=(value='')=>{const line=document.createElement('div');line.style.whiteSpace='pre-wrap';line.textContent=String(value);out.append(line);out.scrollTop=out.scrollHeight;};
    const files=()=>all('files');
    const pathOf=async id=>{
      if(id==='root')return '~';
      const items=await files(),parts=[];let node=items.find(x=>x.id===id),guard=0;
      while(node&&guard++<40){parts.unshift(node.name);node=items.find(x=>x.id===node.parent);}
      return '~/'+parts.join('/');
    };
    const resolve=async(raw,base=cwd)=>{
      const items=await files();let current=raw.startsWith('/')||raw.startsWith('~')?'root':base;
      const clean=raw.replace(/^~\/?/,'').split('/').filter(Boolean);
      for(const part of clean){
        if(part==='.' )continue;
        if(part==='..'){if(current!=='root'){const parent=items.find(x=>x.id===current)?.parent;current=parent||'root';}continue;}
        const next=items.find(x=>x.parent===current&&x.name===part&&x.type==='folder');
        if(!next)return {id:null,parent:current,name:part,items};
        current=next.id;
      }
      return {id:current,parent:null,name:'',items};
    };
    const splitArgs=raw=>{const out=[];raw.replace(/"([^"]*)"|'([^']*)'|(\S+)/g,(_,a,b,c)=>{out.push(a??b??c);return '';});return out;};
    const refreshPrompt=async()=>{const path=await pathOf(cwd);prompt.textContent='doos@web:'+path+'$';};
    const help=()=>[
      'Comandos disponíveis:',
      '  help                 mostrar ajuda',
      '  neofetch             informações do Doos Shell',
      '  uname -a             identificar o ambiente',
      '  date                 data e hora',
      '  whoami               usuário atual',
      '  pwd                  caminho atual',
      '  ls [caminho]         listar arquivos e pastas',
      '  cd [pasta]           mudar de pasta',
      '  mkdir nome           criar pasta',
      '  touch arquivo       criar arquivo vazio',
      '  cat arquivo          ler arquivo de texto',
      '  echo texto > arquivo gravar texto em arquivo',
      '  tree                 mostrar estrutura de pastas',
      '  mv origem destino    mover/renomear arquivo',
      '  cp origem destino    copiar arquivo de texto',
      '  rm arquivo           excluir arquivo',
      '  clear                limpar terminal',
      '',
      'Este é um shell virtual: os comandos atuam somente nos arquivos do Doos,',
      'não executam comandos do Linux real nem acessam o sistema do dispositivo.'
    ].join('\n');
    async function listTree(parent='root',prefix='',depth=0){
      if(depth>8)return;
      const children=(await files()).filter(x=>x.parent===parent).sort((a,b)=>a.type===b.type?a.name.localeCompare(b.name):a.type==='folder'?-1:1);
      for(let i=0;i<children.length;i++){const item=children[i],last=i===children.length-1;print(prefix+(last?'└── ':'├── ')+item.name+(item.type==='folder'?'/':''));if(item.type==='folder')await listTree(item.id,prefix+(last?'    ':'│   '),depth+1);}
    }
    async function run(raw){
      const command=raw.trim();if(!command)return;
      print('doos@web:'+await pathOf(cwd)+'$ '+command);
      if(command==='clear'){out.replaceChildren();return;}
      if(command==='help'){print(help());return;}
      if(command==='date'){print(new Date().toLocaleString('pt-BR'));return;}
      if(command==='whoami'){print(state.user||'usuario');return;}
      if(command==='uname -a'){print('DoosOS web 1.0 browser-desktop JavaScript IndexedDB');return;}
      if(command==='neofetch'){print('   ██████╗  DOOS OS\n   ██╔══██╗ Shell web 1.0\n   ██║  ██║ Usuário: '+(state.user||'usuario')+'\n   ██████╔╝ Ambiente: navegador\n   ╚═════╝  Armazenamento: IndexedDB\n            Kernel: não disponível na web');return;}
      if(command==='pwd'){print(await pathOf(cwd));return;}
      if(command==='tree'){print('~');await listTree();return;}
      if(command.startsWith('echo ')){
        const match=command.match(/^echo\s+(.+?)\s*>\s*(.+)$/);
        if(!match){print(command.slice(5).replace(/^["']|["']$/g,''));return;}
        const textValue=match[1].replace(/^["']|["']$/g,''),target=await resolve(match[2]);
        if(target.id!==null){print('Erro: o destino é uma pasta.');return;}
        const existing=target.items.find(x=>x.parent===target.parent&&x.name===target.name);await put('files',{...(existing||{}),id:existing?.id||uid(),name:target.name,type:'file',mime:'text/plain',content:textValue,parent:target.parent});print('Arquivo salvo: '+match[2]);return;
      }
      const [cmd,...args]=splitArgs(command);
      if(cmd==='ls'){
        const target=args[0]?await resolve(args[0]):{id:cwd};
        if(target.id===null){print('ls: caminho não encontrado');return;}
        const items=(await files()).filter(x=>x.parent===target.id).sort((a,b)=>a.name.localeCompare(b.name));
        print(items.length?items.map(x=>x.type==='folder'?x.name+'/':x.name).join('    '):'(pasta vazia)');return;
      }
      if(cmd==='cd'){
        if(!args[0]||args[0]==='~'||args[0]==='/'){cwd='root';await refreshPrompt();return;}
        const target=await resolve(args[0]);if(target.id===null){print('cd: pasta não encontrada');return;}
        cwd=target.id;await refreshPrompt();return;
      }
      if(cmd==='mkdir'||cmd==='touch'){
        if(!args.length){print('Uso: '+cmd+' nome');return;}
        const target=await resolve(args.join(' '));
        if(target.id!==null){print('Erro: já existe uma pasta com esse caminho.');return;}
        if(!target.name){print('Erro: nome inválido.');return;}
        const exists=target.items.some(x=>x.parent===target.parent&&x.name===target.name);
        if(exists){print('Erro: já existe um item com esse nome.');return;}
        await put('files',{id:uid(),name:target.name,type:cmd==='mkdir'?'folder':'file',mime:'text/plain',content:'',parent:target.parent});
        print((cmd==='mkdir'?'Pasta':'Arquivo')+' criado: '+args.join(' '));return;
      }
      if(cmd==='cat'){
        const target=await resolve(args.join(' '));const file=target.id?target.items.find(x=>x.id===target.id):target.items.find(x=>x.parent===target.parent&&x.name===target.name);
        if(!args.length||!file){print('cat: arquivo não encontrado');return;}
        if(file.type==='folder'){print('cat: é uma pasta');return;}
        if(typeof file.content!=='string'){print('cat: arquivo binário; abra pelo Gerenciador de Arquivos');return;}
        print(file.content||'(arquivo vazio)');return;
      }
      if(cmd==='rm'){
        if(!args.length){print('Uso: rm arquivo');return;}
        const target=await resolve(args.join(' ')),file=target.id?target.items.find(x=>x.id===target.id):target.items.find(x=>x.parent===target.parent&&x.name===target.name);
        if(!file){print('rm: item não encontrado');return;}
        if(file.type==='folder'){print('rm: por segurança, exclua pastas pelo Gerenciador de Arquivos');return;}
        await del('files',file.id);print('Removido: '+file.name);return;
      }
      if(cmd==='mv'||cmd==='cp'){
        if(args.length<2){print('Uso: '+cmd+' origem destino');return;}
        const source=await resolve(args[0]),file=source.id?source.items.find(x=>x.id===source.id):source.items.find(x=>x.parent===source.parent&&x.name===source.name);
        if(!file||file.type==='folder'){print(cmd+': arquivo não encontrado ou operação não suportada para pastas');return;}
        const dest=await resolve(args[1]);let parent,name;
        if(dest.id!==null){parent=dest.id;name=file.name;}else{parent=dest.parent;name=dest.name;}
        if(!name||dest.items.some(x=>x.parent===parent&&x.name===name&&x.id!==file.id)){print(cmd+': destino inválido ou já existente');return;}
        if(cmd==='mv')await put('files',{...file,parent,name});
        else if(typeof file.content==='string')await put('files',{...file,id:uid(),parent,name,content:file.content});
        else{print('cp: cópia de arquivo binário ainda não disponível no Shell');return;}
        print((cmd==='mv'?'Movido: ':'Copiado: ')+name);return;
      }
      print('Comando não encontrado: '+cmd+'. Digite help.');
    }
    $('#term-form',root).onsubmit=async e=>{
      e.preventDefault();const raw=input.value;input.value='';
      try{await run(raw);}catch(error){console.error('Doos Shell:',error);print('Erro: '+(error?.message||'falha ao executar comando'));}
      await refreshPrompt();
    };
    input.addEventListener('keydown',e=>{
      if(e.key==='ArrowUp'){e.preventDefault();historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex]||'';}
      if(e.key==='ArrowDown'){e.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||'';}
    });
    const form=$('#term-form',root),submit=form.onsubmit;
    form.onsubmit=async e=>{if(input.value.trim()){history.push(input.value.trim());historyIndex=history.length;}await submit(e);};
    refreshPrompt();input.focus();
  }
  async function cloudRecordId(collection,localId){
    const bytes=new TextEncoder().encode((state.session?.user?.id||'')+'|'+collection+'|'+String(localId));
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)).slice(0,16);
    hash[6]=(hash[6]&0x0f)|0x50;hash[8]=(hash[8]&0x3f)|0x80;
    const hex=[...hash].map(x=>x.toString(16).padStart(2,'0')).join('');
    return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
  }
  function cloudCollection(name){return name==='files'?'files':name==='tasks'?'tasks':'settings';}
  async function cloudRecordId(collection,localId){
    const bytes=new TextEncoder().encode((state.session?.user?.id||'')+'|'+collection+'|'+String(localId));
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)).slice(0,16);
    hash[6]=(hash[6]&0x0f)|0x50;hash[8]=(hash[8]&0x3f)|0x80;
    const hex=[...hash].map(x=>x.toString(16).padStart(2,'0')).join('');
    return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
  }
  async function upsertCloudRecord(collection,localId,payload,extra={}){
    if(!state.supabase||!state.session)return;
    const row={id:await cloudRecordId(collection,localId),owner_id:state.session.user.id,collection,data:{local_id:String(localId),payload,...extra}};
    const {error}=await state.supabase.from('doos_records').upsert(row,{onConflict:'id'});
    if(error)throw error;
  }
  function scheduleCloudSync(){
    if(!state.session||!state.supabase)return;
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer=setTimeout(()=>runCloudSync(),900);
  }
  function scheduleCloudTombstone(name,item){
    if(!state.session||!state.supabase)return;
    const collection=cloudCollection(name),localId=name==='meta'?item.key:item.id;
    (async()=>{
      try{
        if(name==='files'&&item.blob instanceof Blob){
          const path=state.session.user.id+'/'+encodeURIComponent(String(localId));
          await state.supabase.storage.from('doos-user-files').remove([path]);
        }
        const id=await cloudRecordId(collection,localId);
        const {error}=await state.supabase.from('doos_records').upsert({id,owner_id:state.session.user.id,collection,data:{local_id:String(localId),deleted:true}},{onConflict:'id'});
        if(error)throw error;
      }catch(err){console.warn('Doos cloud delete sync:',err);notify('Exclusão salva neste dispositivo; a nuvem será sincronizada quando a conexão voltar.');}
    })();
  }
  async function syncLocalToCloud(){
    if(!state.supabase||!state.session)throw Error('Entre na sua conta Doos antes de sincronizar.');
    const userId=state.session.user.id, rows=[];
    for(const item of await all('files')){
      const payload={...item};delete payload.blob;
      const data={local_id:String(item.id),payload};
      if(item.blob instanceof Blob){
        const path=userId+'/'+encodeURIComponent(String(item.id));
        const {error:uploadError}=await state.supabase.storage.from('doos-user-files').upload(path,item.blob,{upsert:true,contentType:item.mime||item.blob.type||'application/octet-stream'});
        if(uploadError)throw new Error('Falha ao enviar '+item.name+': '+uploadError.message);
        data.storage_path=path;
      }
      rows.push({id:await cloudRecordId('files',item.id),owner_id:userId,collection:'files',data});
    }
    for(const item of await all('tasks'))rows.push({id:await cloudRecordId('tasks',item.id),owner_id:userId,collection:'tasks',data:{local_id:String(item.id),payload:item}});
    for(const item of await all('meta'))rows.push({id:await cloudRecordId('settings',item.key),owner_id:userId,collection:'settings',data:{local_id:String(item.key),payload:item}});
    const browserState={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||key.startsWith('sb-')||key.includes('auth-token')||key==='__doos_cloud_state_updated')continue;
      browserState[key]=localStorage.getItem(key);
    }
    const browserStateUpdated=Date.now();
    rows.push({id:await cloudRecordId('settings','__local_storage__'),owner_id:userId,collection:'settings',data:{local_id:'__local_storage__',payload:{key:'__local_storage__',value:browserState,updated:browserStateUpdated}}});
    for(let i=0;i<rows.length;i+=100){
      const {error}=await state.supabase.from('doos_records').upsert(rows.slice(i,i+100),{onConflict:'id'});
      if(error)throw error;
    }
    Storage.prototype.__doosOriginalSetItem.call(localStorage,'__doos_cloud_state_updated',String(browserStateUpdated));
    return {count:rows.length};
  }
  async function restoreCloudToLocal(){
    if(!state.supabase||!state.session)throw Error('Entre na sua conta Doos antes de sincronizar.');
    const {data,error}=await state.supabase.from('doos_records').select('id,collection,data,updated_at').eq('owner_id',state.session.user.id);
    if(error)throw error;
    let added=0,updated=0;
    restoringCloud=true;
    try{
      for(const row of data||[]){
        const localId=row.data?.local_id;
        if(localId==null)continue;
        const collection=row.collection==='files'?'files':row.collection==='tasks'?'tasks':'meta';
        if(row.data?.deleted){
          if(collection==='meta')await store('meta','readwrite',s=>s.delete(localId));
          else await store(collection,'readwrite',s=>s.delete(localId));
          continue;
        }
        const payload=row.data?.payload;
        if(!payload)continue;
        if(localId==='__local_storage__'&&collection==='meta'){
          const cloudTime=Date.parse(row.updated_at||0)||0;
          const localTime=Number(localStorage.getItem('__doos_cloud_state_updated')||0);
          if(cloudTime>localTime){
            const values=payload.value||{};
            for(const [key,value] of Object.entries(values)){
              if(key.startsWith('sb-')||key.includes('auth-token')||key==='__doos_cloud_state_updated')continue;
              if(localStorage.getItem(key)!==value)Storage.prototype.__doosOriginalSetItem.call(localStorage,key,value);
            }
            Storage.prototype.__doosOriginalSetItem.call(localStorage,'__doos_cloud_state_updated',String(cloudTime));
          }
          continue;
        }
        const existing=collection==='meta'
          ? await store('meta','readonly',s=>s.get(localId))
          : await store(collection,'readonly',s=>s.get(localId));
        const cloudTime=Date.parse(row.updated_at||0)||0;
        const localTime=Number(existing?.updated||0);
        if(!existing||cloudTime>localTime){
          let restored={...payload,updated:cloudTime||Date.now()};
          if(collection==='files'&&row.data?.storage_path){
            const {data:blob,error:downloadError}=await state.supabase.storage.from('doos-user-files').download(row.data.storage_path);
            if(downloadError)throw new Error('Falha ao baixar '+(payload.name||'arquivo')+': '+downloadError.message);
            restored.blob=blob;
          }
          if(collection==='meta')await store('meta','readwrite',s=>s.put(restored));
          else await store(collection,'readwrite',s=>s.put(restored));
          if(existing)updated++;else added++;
        }
      }
    }finally{restoringCloud=false;}
    if(localStorage.getItem('doos_theme')){state.settings.theme=localStorage.getItem('doos_theme');applyTheme();}
    return {added,updated};
  }
  async function runCloudSync(){
    if(cloudSyncRunning||!state.session||!state.supabase){cloudSyncAgain=true;return;}
    cloudSyncRunning=true;cloudSyncAgain=false;
    try{
      await restoreCloudToLocal();
      await syncLocalToCloud();
      const status=$('#cloud-sync-status');
      if(status)status.textContent='☁️ Sincronizado automaticamente • '+new Date().toLocaleTimeString('pt-BR');
    }catch(err){
      console.warn('Doos cloud sync:',err);
      const status=$('#cloud-sync-status');
      if(status)status.textContent='Sincronização pendente: '+(err.message||'verifique sua conexão');
    }finally{
      cloudSyncRunning=false;
      if(cloudSyncAgain){cloudSyncAgain=false;scheduleCloudSync();}
    }
  }
  async function startCloudSync(){
    if(!state.session||!state.supabase)return;
    await restoreCloudToLocal().catch(err=>console.warn('Doos cloud restore:',err));
    await syncLocalToCloud().catch(err=>console.warn('Doos cloud upload:',err));
    clearInterval(startCloudSync.timer);
    startCloudSync.timer=setInterval(()=>runCloudSync(),30000);
    window.addEventListener('online',scheduleCloudSync);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)runCloudSync();});
  }
  function settings(root){
    root.innerHTML='<h2>Preferências</h2><section class="settings-card"><h3>Aparência</h3><label>Tema <select id="theme"><option value="dark">Escuro</option><option value="light">Claro</option></select></label><p class="muted">O tema é aplicado sem recarregar o sistema.</p></section><section class="settings-card"><h3>Armazenamento e backup</h3><p id="storage-status">Verificando…</p><button id="backup">Exportar backup</button><label class="button">Restaurar backup<input id="restore" type="file" accept="application/json" hidden></label></section><section class="settings-card"><h3>☁️ Sincronização com Supabase</h3><p id="cloud-sync-status" class="muted">Verificando conexão…</p><div class="toolbar"><button id="cloud-upload">Enviar dados deste dispositivo</button><button id="cloud-download">Baixar dados da nuvem</button></div><p class="muted">A sincronização automática mantém arquivos, tarefas, configurações, notas, contatos, calendário, preferências e demais registros compatíveis atualizados entre dispositivos. O backup manual continua disponível como proteção adicional.</p></section><section class="settings-card"><h3>Desempenho</h3><p>Sem bibliotecas externas, animações reduzidas e carregamento de aplicativos sob demanda.</p><p class="muted">Navegador: '+escapeHTML(navigator.userAgentData?.platform||navigator.platform||'não identificado')+'</p></section><section class="settings-card"><h3>Privacidade</h3><p>Seus dados são mantidos neste dispositivo e sincronizados automaticamente com sua conta na nuvem. O cofre mantém os dados criptografados antes da sincronização.</p><button class="danger" id="clear-data">Apagar todos os dados locais</button></section>';
    $('#theme',root).value=state.settings.theme;$('#theme',root).onchange=e=>{state.settings.theme=e.target.value;localStorage.setItem('doos_theme',e.target.value);applyTheme();};
    $('#backup',root).onclick=backup;$('#restore',root).onchange=restoreBackup;
    const cloudStatus=$('#cloud-sync-status',root);
    if(state.session){cloudStatus.textContent='Conectado como '+(state.session.user.email||'usuário Doos')+'. Sincronização automática ativa.';}
    else{cloudStatus.textContent='Entre na sua conta Doos para usar a nuvem.';}
    $('#cloud-upload',root).onclick=async()=>{const b=$('#cloud-upload',root);b.disabled=true;cloudStatus.textContent='Enviando dados…';try{const result=await syncLocalToCloud();cloudStatus.textContent=result.count+' registros enviados/atualizados, incluindo arquivos e imagens.';notify('Envio para a nuvem concluído.');}catch(err){cloudStatus.textContent='Falha no envio: '+(err.message||'erro desconhecido');}finally{b.disabled=false;}};
    $('#cloud-download',root).onclick=async()=>{const b=$('#cloud-download',root);b.disabled=true;cloudStatus.textContent='Consultando a nuvem…';try{const result=await restoreCloudToLocal();cloudStatus.textContent=result.added+' registros novos adicionados. Os dados locais existentes foram preservados.';notify('Download da nuvem concluído. Feche e reabra os aplicativos para atualizar as listas.');}catch(err){cloudStatus.textContent='Falha no download: '+(err.message||'erro desconhecido');}finally{b.disabled=false;}};$('#clear-data',root).onclick=async()=>{if(confirm('Apagar arquivos e tarefas locais? Esta ação não pode ser desfeita. Exporte um backup antes.')){for(const f of await all('files'))await del('files',f.id);for(const t of await all('tasks'))await del('tasks',t.id);await seedFiles();notify('Arquivos e tarefas apagados.');}};
  }
  function about(root){root.innerHTML='<div class="about"><div class="about-logo">DOOS</div><h2>Doos OS 2.0</h2><p>Desktop web leve, feito com HTML, CSS e JavaScript puro.</p><p>Aplicativos locais • IndexedDB • PWA • Sem dependências externas</p><p class="muted">Não substitui um sistema operacional nativo e não executa programas .exe.</p></div>';}

  const downloadHistory=[];
  function saveDownload(name,blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();downloadHistory.unshift({name,size:blob.size,when:new Date(),type:blob.type||'application/octet-stream'});setTimeout(()=>URL.revokeObjectURL(url),30000);notify('Download iniciado: '+name);}
  async function processes(root){
    root.innerHTML='<div class="toolbar"><button id="refresh-procs">↻ Atualizar</button><span class="muted">Processos do ambiente Doos (não lista processos internos do sistema operacional)</span></div><div class="diagnostic-grid" id="proc-stats"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Aplicativo</th><th>Estado</th><th>Ação</th></tr></thead><tbody id="proc-rows"></tbody></table></div>';
    async function draw(){const rows=$('#proc-rows',root);rows.replaceChildren();for(const w of state.windows.values()){const tr=document.createElement('tr');tr.innerHTML='<td>'+escapeHTML(apps[w.app]?.icon+' '+apps[w.app]?.title||w.app)+'</td><td>'+(w.el.hidden?'Minimizado':'Em execução')+'</td><td><button>Trazer à frente</button> <button class="danger">Finalizar</button></td>';const [focusBtn,closeBtn]=tr.querySelectorAll('button');focusBtn.onclick=()=>focus(w.id);closeBtn.onclick=()=>closeWindow(w.id);rows.append(tr);}const mem=performance.memory?.usedJSHeapSize;$('#proc-stats',root).innerHTML='<div><strong>'+state.windows.size+'</strong><span>Janelas abertas</span></div><div><strong>'+((mem?mem/1048576:0).toFixed(1))+' MB</strong><span>Heap JS (quando disponível)</span></div><div><strong>'+(navigator.hardwareConcurrency||'—')+'</strong><span>Threads lógicas reportadas</span></div>';}
    $('#refresh-procs',root).onclick=draw;await draw();
  }
  function downloads(root){root.innerHTML='<div class="toolbar"><button id="refresh-downloads">↻ Atualizar</button><span class="muted">Histórico desta sessão do Doos</span></div><ul class="task-list" id="download-rows"></ul><p class="muted">O navegador controla a pasta real de downloads e pode pedir confirmação.</p>';function draw(){const ul=$('#download-rows',root);ul.replaceChildren();if(!downloadHistory.length){ul.innerHTML='<li>Nenhum download iniciado nesta sessão.</li>';return;}downloadHistory.forEach(d=>{const li=document.createElement('li');li.innerHTML='<span><strong>'+escapeHTML(d.name)+'</strong><br><small>'+ (d.size/1024).toFixed(1)+' KB • '+d.when.toLocaleTimeString('pt-BR')+'</small></span><span>'+escapeHTML(d.type)+'</span>';ul.append(li);});}$('#refresh-downloads',root).onclick=draw;draw();}
  function parseCSV(text){const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=!quoted;else if((c===','||c===';')&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}row.push(cell);if(row.some(x=>x!==''))rows.push(row);return rows;}
  function csvEncode(rows){return rows.map(row=>row.map(v=>{const s=String(v??'');return /[",;\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\r\n');}
  async function spreadsheet(root,fileId){
    let file=fileId?(await all('files')).find(f=>f.id===fileId):null;let rows=parseCSV(file?.content||'');if(!rows.length)rows=Array.from({length:8},()=>Array(5).fill(''));let selected=[0,0];
    root.innerHTML='<div class="toolbar"><input id="sheet-name" value="'+escapeHTML(file?.name||'Planilha.csv')+'"><button id="sheet-add-row">＋ Linha</button><button id="sheet-add-col">＋ Coluna</button><button id="sheet-save">Salvar</button><button id="sheet-export">Exportar CSV</button><label class="button">Importar CSV<input id="sheet-import" type="file" accept=".csv,.txt,text/csv" hidden></label></div><p class="muted">Planilha simples em CSV • clique em uma célula para editar • compatível com Excel e LibreOffice</p><div class="sheet-wrap" id="sheet-wrap"></div>';
    function draw(){const wrap=$('#sheet-wrap',root);wrap.replaceChildren();const table=document.createElement('table');table.className='sheet-table';const max=Math.max(5,...rows.map(r=>r.length));const thead=document.createElement('thead');thead.innerHTML='<tr><th></th>'+Array.from({length:max},(_,i)=>'<th>'+String.fromCharCode(65+i)+'</th>').join('')+'</tr>';table.append(thead);const tbody=document.createElement('tbody');rows.forEach((r,ri)=>{const tr=document.createElement('tr');const th=document.createElement('th');th.textContent=ri+1;tr.append(th);for(let ci=0;ci<max;ci++){const td=document.createElement('td'),inp=document.createElement('input');inp.value=r[ci]??'';inp.setAttribute('aria-label','Célula '+(ci+1)+', linha '+(ri+1));inp.onfocus=()=>selected=[ri,ci];inp.oninput=()=>{rows[ri][ci]=inp.value;};td.append(inp);tr.append(td);}tbody.append(tr);});table.append(tbody);wrap.append(table);}
    async function save(){const name=$('#sheet-name',root).value.trim()||'Planilha.csv';file={...(file||{id:uid(),type:'file',parent:'root'}),name,type:'file',mime:'text/csv',content:csvEncode(rows),updated:Date.now()};await put('files',file);notify('Planilha salva localmente.');}
    $('#sheet-add-row',root).onclick=()=>{rows.push(Array(Math.max(5,...rows.map(r=>r.length))).fill(''));draw();};$('#sheet-add-col',root).onclick=()=>{rows.forEach(r=>r.push(''));draw();};$('#sheet-save',root).onclick=save;$('#sheet-export',root).onclick=()=>saveDownload($('#sheet-name',root).value||'Planilha.csv',new Blob([csvEncode(rows)],{type:'text/csv;charset=utf-8'}));$('#sheet-import',root).onchange=async e=>{const f=e.target.files[0];if(f){rows=parseCSV(await f.text());draw();}};draw();
  }
  function pdfViewer(root){
    let objectUrl=null,doc=null,page=1,scale=1,renderTask=null,loading=false,night=false,fit='width',focus=false,docKey='',marks=[],noteTimer=null,progressTimer=null,currentRecord=null;
    root.innerHTML=`<div class="book-reader">
      <header class="book-toolbar">
        <label class="book-open">＋ Abrir livro<input id="pdf-file" type="file" accept="application/pdf,.pdf" hidden></label>
        <div class="book-doc"><strong id="pdf-name">Biblioteca PDF</strong><small id="pdf-meta">Abra um PDF para começar a leitura</small></div>
        <div class="book-tools">
          <button id="pdf-smaller" title="Diminuir">−</button><span id="pdf-zoom">Ajustar</span><button id="pdf-larger" title="Aumentar">＋</button>
          <button id="pdf-fit" title="Ajustar à largura">↔</button><button id="pdf-fit-page" title="Ajustar página inteira">▣</button><button id="pdf-night" title="Modo leitura">◐</button><button id="pdf-focus" title="Modo foco">◎</button><button id="pdf-mark" title="Marcar texto selecionado">🖍 Marcar</button><button id="pdf-notes" title="Abrir bloco de notas">📝 Notas</button>
          <button id="pdf-full" title="Tela cheia">⛶</button>
        </div>
      </header>
      <div class="book-layout">
        <aside class="book-sidebar"><div class="book-side-title">LEITURA</div><section class="pdf-library"><div class="pdf-library-heading"><strong>Minha biblioteca</strong><button id="pdf-library-refresh" type="button" title="Atualizar">↻</button></div><div id="pdf-library-list" class="pdf-library-list"><small>Carregando documentos…</small></div></section><button id="pdf-prev">‹ Página anterior</button><div class="book-page-input"><input id="pdf-page" type="number" min="1" value="1"><span id="pdf-total">/ —</span></div><button id="pdf-next">Próxima página ›</button><div class="book-progress"><span>PROGRESSO</span><div><i id="pdf-progress"></i></div><small id="pdf-percent">0%</small></div><div class="book-notes" id="pdf-notes-panel"><div class="book-notes-head"><strong>Minhas anotações</strong><small id="pdf-notes-page">Página 1</small></div><textarea id="pdf-note-text" placeholder="Escreva suas ideias, resumos ou observações desta página…"></textarea><small class="book-note-save" id="pdf-note-save">Salvo somente neste dispositivo</small><button id="pdf-clear-marks" type="button">Limpar marcações desta página</button></div><p class="book-tip">Selecione um trecho no texto e clique em Marcar. Suas notas ficam salvas neste dispositivo.</p></aside>
        <main class="book-reading" id="pdf-reading"><div class="book-empty"><div>▤</div><h3>Seu espaço de leitura</h3><p>Abra um PDF para visualizar como um livro, com páginas centralizadas e controles de leitura.</p><label class="book-open">Selecionar PDF<input type="file" accept="application/pdf,.pdf" id="pdf-empty-file" hidden></label></div></main>
      </div>
      <footer class="book-footer"><span id="pdf-status">Pronto para ler</span><span>DOOS READER</span></footer>
    </div>`;
    const $r=q=>$(q,root),reading=$r('#pdf-reading'),fileInput=$r('#pdf-file');
    function loadLibrary(){return new Promise((resolve,reject)=>{if(window.pdfjsLib)return resolve(window.pdfjsLib);const script=document.createElement('script');script.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';script.onload=()=>{if(!window.pdfjsLib)return reject(Error('Biblioteca PDF não carregou.'));window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';resolve(window.pdfjsLib);};script.onerror=()=>reject(Error('Não foi possível carregar o leitor avançado. Verifique a conexão.'));document.head.append(script);});}
    async function drawLibrary(){
      const host=$r('#pdf-library-list');if(!host)return;
      const docs=(await all('files')).filter(f=>f.pdfDocument||f.mime==='application/pdf'||/\.pdf$/i.test(f.name||'')).sort((a,b)=>(b.pdfLastOpened||b.updated||0)-(a.pdfLastOpened||a.updated||0));
      host.replaceChildren();
      if(!docs.length){const empty=document.createElement('small');empty.textContent='Seus PDFs aparecerão aqui depois de abertos.';host.append(empty);return;}
      docs.forEach(record=>{
        const item=document.createElement('div');item.className='pdf-library-item';
        const info=document.createElement('div');info.className='pdf-library-info';
        const name=document.createElement('strong');name.textContent=record.name;
        const detail=document.createElement('small');detail.textContent=record.pdfPages?(record.pdfPage||1)+' / '+record.pdfPages+' páginas':'PDF salvo';
        info.append(name,detail);
        const actions=document.createElement('div');actions.className='pdf-library-actions';
        const open=document.createElement('button');open.type='button';open.textContent='Continuar';open.onclick=()=>openRecord(record);
        const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.title='Remover da biblioteca';
        remove.onclick=async()=>{if(!confirm('Remover '+record.name+' da biblioteca do Doos?'))return;await del('files',record.id);if(currentRecord?.id===record.id){doc=null;currentRecord=null;docKey='';reading.innerHTML='<div class="book-empty"><h3>Documento removido</h3><p>Escolha outro PDF da biblioteca ou abra um novo arquivo.</p></div>';}$r('#pdf-name').textContent='Biblioteca PDF';await drawLibrary();notify('PDF removido da biblioteca.');};
        actions.append(open,remove);item.append(info,actions);host.append(item);
      });
    }
    async function openRecord(record){
      if(!record?.blob)return notify('O arquivo ainda não foi baixado da nuvem. Atualize a sincronização e tente novamente.');
      const file=new File([record.blob],record.name,{type:record.mime||'application/pdf',lastModified:record.lastModified||record.updated||Date.now()});
      await openFile(file,record);
    }
    function persistProgress(){
      if(!docKey||!currentRecord)return;
      const next={...currentRecord,pdfPage:page,pdfPages:doc?.numPages||currentRecord.pdfPages,pdfLastOpened:Date.now(),updated:Date.now()};
      currentRecord=next;clearTimeout(progressTimer);
      progressTimer=setTimeout(()=>put('files',next).then(drawLibrary).catch(err=>console.warn('PDF progress save:',err)),500);
      localStorage.setItem(docKey+'-page',String(page));
    }
    async function openFile(file,record=null){
      if(!file)return;if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))return notify('Selecione um arquivo PDF.');if(file.size>50*1024*1024)return notify('Este PDF ultrapassa o limite de 50 MB do armazenamento na nuvem.');
      try{$r('#pdf-status').textContent='Preparando documento…';loading=true;const lib=await loadLibrary();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file);doc=await lib.getDocument({url:objectUrl}).promise;scale=1;fit='width';night=false;focus=false;docKey=record?.id||'doos-pdf-'+btoa(unescape(encodeURIComponent(file.name+'|'+file.size+'|'+file.lastModified))).replace(/[^a-zA-Z0-9]/g,'').slice(0,80);marks=JSON.parse(localStorage.getItem(docKey+'-marks')||'[]');currentRecord={...(record||{}),id:docKey,name:file.name,type:'file',mime:'application/pdf',parent:'root',pdfDocument:true,blob:file,lastModified:file.lastModified||record?.lastModified||Date.now(),pdfPages:doc.numPages,pdfLastOpened:Date.now(),updated:Date.now()};page=Math.max(1,Math.min(doc.numPages,Number(record?.pdfPage||localStorage.getItem(docKey+'-page'))||1));await put('files',currentRecord);await drawLibrary();root.querySelector('.book-reader').classList.remove('focus-mode');
        $r('#pdf-name').textContent=file.name;$r('#pdf-meta').textContent=doc.numPages+' páginas • '+(file.size/1048576).toFixed(1)+' MB';$r('#pdf-total').textContent='/ '+doc.numPages;$r('#pdf-page').max=doc.numPages;
        reading.innerHTML='<div class="book-page-wrap"><canvas id="pdf-canvas"></canvas><div class="pdf-text-layer" id="pdf-text-layer"></div><div class="pdf-mark-layer" id="pdf-mark-layer"></div></div>'; reading.classList.remove('night');loading=false;await renderPage();updateNotes();$r('#pdf-status').textContent=page>1?'Leitura retomada na página '+page:'Documento carregado';
      }catch(err){loading=false;$r('#pdf-status').textContent='Falha ao abrir PDF';reading.innerHTML='<div class="book-empty"><h3>Não foi possível abrir o arquivo</h3><p>'+escapeHTML(err.message)+'</p><p>Você ainda pode tentar abrir pelo visualizador do navegador.</p></div>';if(objectUrl){const link=document.createElement('a');link.href=objectUrl;link.target='_blank';link.rel='noopener';link.textContent='Abrir PDF em nova aba';reading.querySelector('.book-empty').append(link);}}
    }
    async function renderPage(){
      if(!doc||loading)return;const current=page;try{if(renderTask)renderTask.cancel();const pdfPage=await doc.getPage(current),viewport0=pdfPage.getViewport({scale:1}),availableWidth=Math.max(280,reading.clientWidth-72),availableHeight=Math.max(260,reading.clientHeight-72);if(fit==='width')scale=Math.min(2.2,availableWidth/viewport0.width);else if(fit==='page')scale=Math.min(2.2,availableWidth/viewport0.width,availableHeight/viewport0.height);else scale=Math.max(.55,Math.min(3,scale));const viewport=pdfPage.getViewport({scale});const canvas=$r('#pdf-canvas');const ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.floor(viewport.width*ratio);canvas.height=Math.floor(viewport.height*ratio);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';const ctx=canvas.getContext('2d',{alpha:false});ctx.setTransform(ratio,0,0,ratio,0,0);renderTask=pdfPage.render({canvasContext:ctx,viewport});await renderTask.promise;const textLayer=$r('#pdf-text-layer');textLayer.replaceChildren();textLayer.style.width=viewport.width+'px';textLayer.style.height=viewport.height+'px';const textContent=await pdfPage.getTextContent();if(window.pdfjsLib.renderTextLayer){const task=window.pdfjsLib.renderTextLayer({textContent,container:textLayer,viewport,textDivs:[]});await task.promise;}else{const task=window.pdfjsLib.renderTextLayer({textContent,container:textLayer,viewport});await task.promise;}drawMarks();$r('#pdf-page').value=page;$r('#pdf-zoom').textContent=Math.round(scale*100)+'%';$r('#pdf-progress').style.width=(page/doc.numPages*100)+'%';$r('#pdf-percent').textContent=Math.round(page/doc.numPages*100)+'%';$r('#pdf-status').textContent='Página '+page+' de '+doc.numPages;persistProgress();reading.scrollTop=0;
      }catch(err){if(err?.name!=='RenderingCancelledException'){$r('#pdf-status').textContent='Erro ao renderizar página';}}
    }
    function drawMarks(){const layer=$r('#pdf-mark-layer');if(!layer)return;layer.replaceChildren();const box=$r('#pdf-canvas').getBoundingClientRect();const w=$r('#pdf-canvas').offsetWidth,h=$r('#pdf-canvas').offsetHeight;layer.style.width=w+'px';layer.style.height=h+'px';marks.filter(m=>m.page===page).forEach(mark=>mark.rects.forEach(rect=>{const el=document.createElement('i');el.style.left=(rect.x*w)+'px';el.style.top=(rect.y*h)+'px';el.style.width=(rect.w*w)+'px';el.style.height=(rect.h*h)+'px';layer.append(el);}));}
    function saveMarks(){localStorage.setItem(docKey+'-marks',JSON.stringify(marks));}
    function updateNotes(){const key=docKey+'-note-'+page;$r('#pdf-note-text').value=localStorage.getItem(key)||'';$r('#pdf-notes-page').textContent='Página '+page;}
    function saveNote(){if(!docKey)return;localStorage.setItem(docKey+'-note-'+page,$r('#pdf-note-text').value);$r('#pdf-note-save').textContent='Salvo automaticamente';}
    function go(n){if(!doc)return;saveNote();page=Math.max(1,Math.min(doc.numPages,n));renderPage().then(updateNotes);}
    fileInput.onchange=e=>openFile(e.target.files[0]);$r('#pdf-empty-file').onchange=e=>openFile(e.target.files[0]);
    $r('#pdf-prev').onclick=()=>go(page-1);$r('#pdf-next').onclick=()=>go(page+1);$r('#pdf-page').onchange=e=>go(Number(e.target.value)||1);$r('#pdf-note-text').oninput=()=>{$r('#pdf-note-save').textContent='Salvando…';clearTimeout(noteTimer);noteTimer=setTimeout(saveNote,350);};$r('#pdf-notes').onclick=()=>{$r('#pdf-notes-panel').classList.toggle('notes-open');};$r('#pdf-mark').onclick=()=>{if(!doc)return notify('Abra um PDF primeiro.');const selection=window.getSelection();const selected=(selection?.toString()||'').trim();if(!selected||!selection.rangeCount)return notify('Selecione um trecho do texto antes de marcar.');const canvas=$r('#pdf-canvas'),bounds=canvas.getBoundingClientRect(),range=selection.getRangeAt(0),rects=[...range.getClientRects()].map(r=>({x:Math.max(0,(r.left-bounds.left)/bounds.width),y:Math.max(0,(r.top-bounds.top)/bounds.height),w:Math.min(1,r.width/bounds.width),h:Math.min(1,r.height/bounds.height)})).filter(r=>r.w>0&&r.h>0);if(!rects.length)return notify('Não consegui identificar o trecho selecionado.');marks.push({page,text:selected.slice(0,1200),rects});saveMarks();drawMarks();selection.removeAllRanges();notify('Trecho marcado!');};$r('#pdf-clear-marks').onclick=()=>{marks=marks.filter(m=>m.page!==page);saveMarks();drawMarks();notify('Marcações desta página removidas.');};$r('#pdf-library-refresh').onclick=drawLibrary;
    $r('#pdf-smaller').onclick=()=>{fit=false;scale=Math.max(.55,scale-.1);renderPage();};$r('#pdf-larger').onclick=()=>{fit=false;scale=Math.min(2.6,scale+.1);renderPage();};$r('#pdf-fit').onclick=()=>{fit='width';renderPage();};$r('#pdf-fit-page').onclick=()=>{fit='page';renderPage();};$r('#pdf-focus').onclick=()=>{focus=!focus;root.querySelector('.book-reader').classList.toggle('focus-mode',focus);$r('#pdf-focus').setAttribute('aria-pressed',String(focus));requestAnimationFrame(()=>renderPage());};
    $r('#pdf-night').onclick=()=>{night=!night;reading.classList.toggle('night',night);};$r('#pdf-full').onclick=()=>{const el=root.querySelector('.book-reader');if(!document.fullscreenElement)el.requestFullscreen?.();else document.exitFullscreen?.();};
    const key=e=>{if(!root.isConnected)return;if(e.target.matches('input,textarea'))return;if(e.key==='ArrowRight')go(page+1);if(e.key==='ArrowLeft')go(page-1);if(e.key==='+'||e.key==='=')$r('#pdf-larger').click();if(e.key==='-')$r('#pdf-smaller').click();};
    document.addEventListener('keydown',key);
    const resize=()=>{if(doc&&fit)renderPage();};const observer=new ResizeObserver(resize);observer.observe(reading);
    drawLibrary();const win=root.closest('.window');if(win){const old=state.windows.get(win.dataset.id)?.cleanup;state.windows.get(win.dataset.id).cleanup=()=>{old?.();clearTimeout(noteTimer);clearTimeout(progressTimer);if(currentRecord&&doc)put('files',{...currentRecord,pdfPage:page,pdfPages:doc.numPages,pdfLastOpened:Date.now(),updated:Date.now()}).catch(()=>{});document.removeEventListener('keydown',key);observer.disconnect();if(renderTask)renderTask.cancel();if(objectUrl)URL.revokeObjectURL(objectUrl);};}
  }
  async function zipTool(root){root.innerHTML='<p>Crie um arquivo ZIP com arquivos guardados no Doos. Arquivos binários importados também são incluídos.</p><div class="toolbar"><input id="zip-name" value="meus-arquivos.zip"><button id="zip-create">Criar ZIP</button></div><div id="zip-list" class="zip-list"></div>';const files=(await all('files')).filter(f=>f.type==='file');const list=$('#zip-list',root);if(!files.length)list.textContent='Nenhum arquivo disponível. Importe ou crie arquivos no Explorador.';for(const f of files){const label=document.createElement('label');label.innerHTML='<input type="checkbox" checked> '+escapeHTML(f.name);label.querySelector('input').value=f.id;list.append(label);}$('#zip-create',root).onclick=async()=>{const ids=$('input[type=checkbox]:checked',list).map(x=>x.value);if(!ids.length)return notify('Selecione pelo menos um arquivo.');const selected=files.filter(f=>ids.includes(f.id));try{const blob=await makeZip(selected);saveDownload($('#zip-name',root).value||'arquivos.zip',blob);}catch(err){notify('Falha ao criar ZIP: '+err.message);}};}
  function crc32(bytes){let crc=~0;for(const b of bytes){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (~crc)>>>0;}
  async function makeZip(files){const enc=new TextEncoder(),local=[],central=[];let offset=0;for(const f of files){const name=enc.encode(f.name),data=f.blob instanceof Blob?new Uint8Array(await f.blob.arrayBuffer()):enc.encode(f.content||''),crc=crc32(data),head=new Uint8Array(30+name.length),v=new DataView(head.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(8,0,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);head.set(name,30);local.push(head,data);const c=new Uint8Array(46+name.length),d=new DataView(c.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(10,0,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);c.set(name,46);central.push(c);offset+=head.length+data.length;}const centralSize=central.reduce((n,x)=>n+x.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);return new Blob([...local,...central,end],{type:'application/zip'});}
  function diagnostics(root){const conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;const mem=navigator.deviceMemory;const rows=[['Núcleos lógicos',navigator.hardwareConcurrency||'Não informado'],['Memória estimada',mem?mem+' GB':'Não informada pelo navegador'],['Memória JS',performance.memory?(performance.memory.usedJSHeapSize/1048576).toFixed(1)+' MB':'Não exposta pelo navegador'],['Conexão',conn?(conn.effectiveType||'Disponível'):'API não disponível'],['Online',navigator.onLine?'Sim':'Não'],['Idioma',navigator.language],['Plataforma',navigator.userAgentData?.platform||navigator.platform||'Não informada'],['Armazenamento',state.db?'IndexedDB ativo':'Indisponível']];root.innerHTML='<h2>Diagnóstico do navegador</h2><p class="muted">Informações fornecidas pelas APIs do navegador. Não é um teste de velocidade nem mede a temperatura ou saúde física do hardware.</p><div class="diagnostic-grid">'+rows.map(([a,b])=>'<div><strong>'+escapeHTML(b)+'</strong><span>'+escapeHTML(a)+'</span></div>').join('')+'</div><div class="toolbar"><button id="storage-test">Testar armazenamento</button><button id="refresh-diagnostic">Atualizar</button></div><p id="diag-result" class="muted"></p>';$('#refresh-diagnostic',root).onclick=()=>diagnostics(root);$('#storage-test',root).onclick=async()=>{const el=$('#diag-result',root);try{const before=performance.now();await put('meta',{key:'diagnostic-test',value:Date.now()});await store('meta','readwrite',s=>s.delete('diagnostic-test'));el.textContent='Leitura/gravação IndexedDB concluída em '+(performance.now()-before).toFixed(1)+' ms (medição aproximada).';}catch(e){el.textContent='Falha no teste: '+e.message;}};}

  async function readMeta(key,fallback=[]){const item=(await all('meta')).find(x=>x.key===key);return item?.value??fallback;}
  async function writeMeta(key,value){await put('meta',{key,value});}
  async function calendarApp(root){
    let events=await readMeta('calendar-events',[]);
    let selected=new Date().toISOString().slice(0,10);
    root.innerHTML='<div class="toolbar"><button id="cal-prev">← Mês anterior</button><strong id="cal-month"></strong><button id="cal-next">Próximo mês →</button><button id="cal-today">Hoje</button></div><div class="calendar-grid" id="cal-grid"></div><h3 id="cal-day-title"></h3><form class="toolbar" id="cal-form"><input id="cal-date" type="date" required><input id="cal-title" placeholder="Compromisso ou lembrete" required><input id="cal-time" type="time"><button>＋ Adicionar</button></form><div id="cal-events" class="calendar-events"></div>';
    let month=new Date(selected+'T12:00:00');const grid=$('#cal-grid',root);
    const fmt=d=>d.toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'});
    async function save(){await writeMeta('calendar-events',events);}
    function draw(){
      const year=month.getFullYear(),m=month.getMonth();$('#cal-month',root).textContent=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
      grid.replaceChildren();['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(x=>{const h=document.createElement('div');h.className='calendar-weekday';h.textContent=x;grid.append(h);});
      const first=new Date(year,m,1).getDay(),days=new Date(year,m+1,0).getDate();
      for(let i=0;i<first;i++){const blank=document.createElement('div');blank.className='calendar-blank';grid.append(blank);}
      for(let d=1;d<=days;d++){const date=year+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');const b=document.createElement('button');b.className='calendar-day'+(date===selected?' selected':'')+(date===new Date().toISOString().slice(0,10)?' today':'');b.innerHTML='<strong>'+d+'</strong>'+(events.some(e=>e.date===date)?'<i></i>':'');b.onclick=()=>{selected=date;draw();};grid.append(b);}
      $('#cal-date',root).value=selected;$('#cal-day-title',root).textContent='Compromissos — '+fmt(new Date(selected+'T12:00:00'));
      const dayEvents=events.filter(e=>e.date===selected).sort((a,b)=>(a.time||'').localeCompare(b.time||''));const list=$('#cal-events',root);list.replaceChildren();
      if(!dayEvents.length){list.textContent='Nenhum compromisso nesta data.';list.className='calendar-events muted';}
      else{list.className='calendar-events';dayEvents.forEach(ev=>{const row=document.createElement('div');row.className='calendar-event';const info=document.createElement('span');info.textContent=(ev.time?ev.time+' • ':'')+ev.title;const delBtn=document.createElement('button');delBtn.textContent='Excluir';delBtn.onclick=async()=>{events=events.filter(x=>x.id!==ev.id);await save();draw();};row.append(info,delBtn);list.append(row);});}
    }
    $('#cal-prev',root).onclick=()=>{month.setMonth(month.getMonth()-1);draw();};$('#cal-next',root).onclick=()=>{month.setMonth(month.getMonth()+1);draw();};$('#cal-today',root).onclick=()=>{selected=new Date().toISOString().slice(0,10);month=new Date(selected+'T12:00:00');draw();};
    $('#cal-form',root).onsubmit=async e=>{e.preventDefault();const title=$('#cal-title',root).value.trim();if(!title)return;events.push({id:uid(),date:$('#cal-date',root).value,title,time:$('#cal-time',root).value});await save();$('#cal-title',root).value='';$('#cal-time',root).value='';selected=$('#cal-date',root).value;month=new Date(selected+'T12:00:00');draw();notify('Compromisso salvo neste dispositivo.');notifyCenter('Novo compromisso',title+' • '+selected+( $('#cal-time',root).value?' às '+$('#cal-time',root).value:''));};
    draw();
  }
  async function contactsApp(root){
    let contacts=await readMeta('contacts-list',[]);
    root.innerHTML='<form class="toolbar" id="contact-form"><input id="contact-name" placeholder="Nome" required><input id="contact-phone" placeholder="Telefone"><input id="contact-email" type="email" placeholder="E-mail"><button>＋ Salvar contato</button></form><div class="toolbar"><input id="contact-search" placeholder="Buscar contatos…"></div><div id="contact-list" class="contact-list"></div><p class="muted">Contatos ficam armazenados somente neste navegador.</p>';
    async function save(){await writeMeta('contacts-list',contacts);}
    function draw(){const q=$('#contact-search',root).value.toLowerCase();const list=$('#contact-list',root);list.replaceChildren();const filtered=contacts.filter(c=>(c.name+' '+c.phone+' '+c.email).toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));if(!filtered.length){list.textContent='Nenhum contato encontrado.';return;}filtered.forEach(c=>{const card=document.createElement('article');card.className='contact-card';const info=document.createElement('div');const name=document.createElement('strong');name.textContent=c.name;const details=document.createElement('p');details.textContent=[c.phone,c.email].filter(Boolean).join(' • ')||'Sem telefone ou e-mail';info.append(name,details);const actions=document.createElement('div');actions.className='contact-actions';if(c.phone){const wa=document.createElement('button');wa.textContent='WhatsApp';wa.onclick=()=>GenOpenContact(c.phone);actions.append(wa);}const edit=document.createElement('button');edit.textContent='Editar';edit.onclick=()=>{const name=prompt('Nome',c.name);if(name===null)return;const phone=prompt('Telefone',c.phone)||'';const email=prompt('E-mail',c.email)||'';if(name.trim()){Object.assign(c,{name:name.trim(),phone,email});save().then(draw);}};const remove=document.createElement('button');remove.textContent='Excluir';remove.onclick=async()=>{if(confirm('Excluir '+c.name+'?')){contacts=contacts.filter(x=>x.id!==c.id);await save();draw();}};actions.append(edit,remove);card.append(info,actions);list.append(card);});}
    function GenOpenContact(phone){const digits=phone.replace(/\\D/g,'');if(digits)window.open('https://wa.me/'+digits,'_blank','noopener');}
    $('#contact-form',root).onsubmit=async e=>{e.preventDefault();contacts.push({id:uid(),name:$('#contact-name',root).value.trim(),phone:$('#contact-phone',root).value.trim(),email:$('#contact-email',root).value.trim()});await save();e.target.reset();draw();notify('Contato salvo.');notifyCenter('Contato adicionado','Um novo contato foi salvo no Doos.');};
    $('#contact-search',root).oninput=draw;draw();
  }
  function appStore(root){const catalog=[['processes','📊','Gerenciador de processos','Ver janelas abertas e finalizar aplicativos'],['downloads','⬇️','Gerenciador de downloads','Histórico de downloads iniciados nesta sessão'],['spreadsheet','📈','Planilhas CSV','Editar células e exportar CSV'],['pdf','📕','Leitor PDF','Abrir PDF local no visualizador do navegador'],['zip','🗜️','Compactador ZIP','Criar arquivos ZIP sem enviar dados à nuvem'],['diagnostics','🩺','Diagnóstico','Consultar recursos informados pelo navegador'],['calendar','📅','Calendário','Organizar compromissos e lembretes locais'],['contacts','👥','Contatos','Guardar contatos e abrir conversas no WhatsApp'],['vault','🔐','Cofre seguro','Guardar senhas com criptografia local AES-GCM'],['gallery','🖼️','Galeria','Visualizar imagens locais'],['music','🎧','Música','Reproduzir arquivos de áudio do dispositivo'],['radio','📻','Rádio Brasil','100 rádios brasileiras com reprodução ao vivo'],['notifications','🔔','Notificações','Consultar alertas e histórico do Doos'],['doosai','✦','Doos AI','Assistente híbrido online e offline'],['games','🎮','Doos Arcade','Jogos funcionais: memória, jogo da velha e Snake']];root.innerHTML='<h2>Central de aplicativos</h2><p class="muted">Aplicativos incluídos nesta versão do Doos. Selecione Abrir para iniciar.</p><div class="app-catalog">'+catalog.map(([id,icon,title,desc])=>'<article><span>'+icon+'</span><div><strong>'+title+'</strong><p>'+desc+'</p></div><button data-launch="'+id+'">Abrir</button></article>').join('')+'</div>';root.addEventListener('click',e=>{const b=e.target.closest('[data-launch]');if(b)openApp(b.dataset.launch);});}


  async function notifyCenter(title,message){
    const items=await readMeta('notification-items',[]);
    items.unshift({id:uid(),title:String(title),message:String(message),time:Date.now(),read:false});
    await writeMeta('notification-items',items.slice(0,80));
    notify(title+': '+message);
  }
  async function vaultApp(root){
    if(!crypto?.subtle){root.innerHTML='<h2>Cofre seguro indisponível</h2><p>Este navegador não oferece criptografia Web Crypto neste contexto. Acesse o Doos por HTTPS.</p>';return;}
    let entries=[],unlocked=false;
    root.innerHTML='<div class="vault-lock"><div class="vault-symbol">🔐</div><h2>Cofre seguro</h2><p>Seus dados são criptografados no próprio navegador com AES-GCM e uma chave derivada da sua senha mestra.</p><form id="vault-unlock" class="vault-form"><input id="vault-master" type="password" autocomplete="current-password" placeholder="Senha mestra (mín. 10 caracteres)" minlength="10" required><button class="primary">Desbloquear / Criar cofre</button></form><p class="muted">A senha mestra não é salva. Se esquecê-la, não será possível recuperar o cofre.</p><p id="vault-error" class="muted"></p></div>';
    const encoder=new TextEncoder(),decoder=new TextDecoder();
    const derive=async(password,salt)=>{const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);};
    const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
    const un64=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
    async function persist(password){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(entries)));await writeMeta('password-vault',{salt:b64(salt),iv:b64(iv),cipher:b64(cipher),version:1});}
    function render(){
      root.innerHTML='<div class="vault-head"><div><h2>🔐 Cofre seguro</h2><p class="muted">Criptografia AES-256-GCM • armazenamento local</p></div><button id="vault-lock">Bloquear</button></div><form id="vault-add" class="vault-form"><input id="vault-site" placeholder="Site ou serviço" required><input id="vault-user" placeholder="Usuário / e-mail" required><input id="vault-pass" type="password" placeholder="Senha" required><input id="vault-notes" placeholder="Observações (opcional)"><button class="primary">＋ Salvar credencial</button></form><div class="toolbar"><input id="vault-search" placeholder="Buscar no cofre…"></div><div id="vault-list" class="vault-list"></div><p class="muted">Não use a mesma senha mestra de outros serviços. Faça backup seguro do cofre criptografado se precisar migrar de navegador.</p>';
      const list=$('#vault-list',root);
      function draw(){const q=$('#vault-search',root).value.toLowerCase();list.replaceChildren();const matches=entries.filter(e=>(e.site+' '+e.username+' '+e.notes).toLowerCase().includes(q));if(!matches.length){list.textContent='Nenhuma credencial cadastrada.';return;}matches.forEach(entry=>{const card=document.createElement('article');card.className='vault-entry';const info=document.createElement('div');const site=document.createElement('strong');site.textContent=entry.site;const user=document.createElement('p');user.textContent=entry.username;const pass=document.createElement('input');pass.type='password';pass.readOnly=true;pass.value=entry.password;pass.setAttribute('aria-label','Senha armazenada');info.append(site,user,pass);const actions=document.createElement('div');actions.className='vault-actions';const reveal=document.createElement('button');reveal.textContent='Mostrar';reveal.onclick=()=>{pass.type=pass.type==='password'?'text':'password';reveal.textContent=pass.type==='password'?'Mostrar':'Ocultar';};const copy=document.createElement('button');copy.textContent='Copiar';copy.onclick=async()=>{try{await navigator.clipboard.writeText(entry.password);notify('Senha copiada.');}catch{notify('Não foi possível acessar a área de transferência.');}};const remove=document.createElement('button');remove.textContent='Excluir';remove.onclick=async()=>{if(confirm('Excluir esta credencial?')){entries=entries.filter(x=>x.id!==entry.id);await persist(root.dataset.master);draw();}};actions.append(reveal,copy,remove);card.append(info,actions);list.append(card);});}
      $('#vault-add',root).onsubmit=async e=>{e.preventDefault();entries.push({id:uid(),site:$('#vault-site',root).value.trim(),username:$('#vault-user',root).value.trim(),password:$('#vault-pass',root).value,notes:$('#vault-notes',root).value});await persist(root.dataset.master);e.target.reset();draw();notify('Credencial criptografada e salva.');};
      $('#vault-search',root).oninput=draw;$('#vault-lock',root).onclick=()=>{entries=[];unlocked=false;vaultApp(root);};root.dataset.master=root.dataset.master||'';draw();
    }
    $('#vault-unlock',root).onsubmit=async e=>{e.preventDefault();const password=$('#vault-master',root).value;const error=$('#vault-error',root);error.textContent='';try{const saved=await readMeta('password-vault',null);if(!saved){entries=[];root.dataset.master=password;await persist(password);}else{const key=await derive(password,un64(saved.salt));const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(saved.iv)},key,un64(saved.cipher));entries=JSON.parse(decoder.decode(plain));root.dataset.master=password;}unlocked=true;render();}catch{error.textContent='Senha mestra incorreta ou cofre corrompido.';}};
  }
  async function galleryApp(root,id){
    let urls=[];const files=(await all('files')).filter(f=>f.type==='file'&&(f.mime||'').startsWith('image/')&&f.blob instanceof Blob);
    root.innerHTML='<div class="toolbar"><label class="button">＋ Importar imagens<input id="gallery-import" type="file" accept="image/*" multiple hidden></label><input id="gallery-search" placeholder="Buscar imagem…"><span class="muted">'+files.length+' imagem(ns)</span></div><div id="gallery-grid" class="gallery-grid"></div><p class="muted">A galeria mostra imagens importadas no Explorador ou adicionadas aqui. Arquivos permanecem neste dispositivo.</p>';
    const grid=$('#gallery-grid',root);
    function cleanup(){urls.forEach(URL.revokeObjectURL);urls=[];}
    state.windows.get(id).cleanup=cleanup;
    async function draw(){cleanup();grid.replaceChildren();const q=$('#gallery-search',root).value.toLowerCase();const filtered=files.filter(f=>f.name.toLowerCase().includes(q));if(!filtered.length){grid.textContent='Nenhuma imagem encontrada. Importe imagens para começar.';return;}filtered.forEach(f=>{const url=URL.createObjectURL(f.blob);urls.push(url);const card=document.createElement('button');card.className='gallery-card';const img=document.createElement('img');img.src=url;img.alt=f.name;const name=document.createElement('span');name.textContent=f.name;card.append(img,name);card.onclick=()=>{const w=window.open(url,'_blank','noopener');if(!w)notify('O navegador bloqueou a nova aba.');};grid.append(card);});}
    $('#gallery-search',root).oninput=draw;
    $('#gallery-import',root).onchange=async e=>{for(const file of e.target.files){if(!file.type.startsWith('image/'))continue;if(file.size>12*1024*1024){notify(file.name+' excede 12 MB.');continue;}const record={id:uid(),name:file.name,type:'file',mime:file.type,parent:'root',blob:file,updated:Date.now()};await put('files',record);files.push(record);}await draw();};
    await draw();
  }

  function radioApp(root,id){
    let stations=[],active=null,favorites=new Set(JSON.parse(localStorage.getItem('doos_radio_favorites')||'[]')),filter='Todas',query='',loading=true;
    const api='https://de1.api.radio-browser.info/json';
    root.innerHTML=`<div class="radio-app">
      <header class="radio-header"><div><span class="music-kicker">DOOS SOUND • AO VIVO</span><h2>Rádio Brasil</h2><p>Estações brasileiras para ouvir na hora</p></div><span class="radio-count" id="radio-count">Carregando…</span></header>
      <section class="radio-now"><div class="radio-art">📻<span class="radio-live-dot"></span></div><div class="radio-now-info"><small>TOCANDO AGORA</small><strong id="radio-current-name">Escolha uma rádio</strong><span id="radio-current-meta">Toque em uma estação para começar</span><div class="radio-controls"><button id="radio-toggle" aria-label="Reproduzir ou pausar">▶</button><button id="radio-stop" aria-label="Parar">■</button><span id="radio-status">Pronto para ouvir</span></div></div></section>
      <audio id="radio-audio" preload="none" playsinline></audio>
      <div class="radio-search"><input id="radio-search" type="search" placeholder="Buscar rádio, cidade ou estilo…" aria-label="Buscar rádios"><button id="radio-reload" title="Atualizar lista">↻</button></div>
      <nav class="radio-filters"><button class="active" data-radio-filter="Todas">Todas</button><button data-radio-filter="Favoritas">♥ Favoritas</button><button data-radio-filter="Pop">Pop</button><button data-radio-filter="Sertanejo">Sertanejo</button><button data-radio-filter="Gospel">Gospel</button><button data-radio-filter="Rock">Rock</button><button data-radio-filter="Notícias">Notícias</button></nav>
      <div class="radio-list" id="radio-list"><div class="radio-loading">Buscando as rádios brasileiras…</div></div>
      <p class="radio-footnote">Ranking por popularidade de cliques no diretório Radio Browser. A disponibilidade depende da transmissão de cada emissora e da conexão com a internet.</p>
    </div>`;
    const audio=$('#radio-audio',root),list=$('#radio-list',root);
    bindDoosMediaSession(audio,()=>active?.name||'Rádio Brasil',()=>{},()=>{},{artist:'Doos OS • Rádio Brasil',album:'Doos Sound • Ao vivo'});
    function saveFav(){localStorage.setItem('doos_radio_favorites',JSON.stringify([...favorites]));}
    function category(st){const tags=(st.tags||'').toLowerCase();if(/sertanejo|country/.test(tags))return 'Sertanejo';if(/gospel|religious|christian/.test(tags))return 'Gospel';if(/rock/.test(tags))return 'Rock';if(/news|noticia|journal/.test(tags))return 'Notícias';if(/pop|hits/.test(tags))return 'Pop';return (st.tags||'Brasil').split(',')[0]||'Brasil';}
    function filtered(){return stations.filter(st=>{const hay=[st.name,st.state,st.tags].join(' ').toLowerCase();const match=!query||hay.includes(query.toLowerCase());const fav=filter!=='Favoritas'||favorites.has(st.stationuuid);const cat=['Pop','Sertanejo','Gospel','Rock','Notícias'].includes(filter)?category(st)===filter:true;return match&&fav&&cat;});}
    function render(){
      list.replaceChildren();const rows=filtered();$('#radio-count',root).textContent=stations.length+' estações';
      if(!rows.length){const p=document.createElement('p');p.className='radio-loading';p.textContent=loading?'Carregando rádios…':'Nenhuma rádio encontrada nesta seleção.';list.append(p);return;}
      const frag=document.createDocumentFragment();
      rows.forEach((st,index)=>{const card=document.createElement('article');card.className='radio-station'+(active?.stationuuid===st.stationuuid?' playing':'');
        const play=document.createElement('button');play.className='radio-station-play';play.type='button';play.textContent=active?.stationuuid===st.stationuuid&&!audio.paused?'Ⅱ':'▶';play.setAttribute('aria-label','Ouvir '+st.name);
        const info=document.createElement('div');info.className='radio-station-info';const name=document.createElement('strong');name.textContent=st.name;const meta=document.createElement('small');meta.textContent=[st.state||'Brasil',category(st),st.bitrate?st.bitrate+' kbps':''].filter(Boolean).join(' • ');info.append(name,meta);
        const fav=document.createElement('button');fav.className='radio-fav'+(favorites.has(st.stationuuid)?' active':'');fav.type='button';fav.textContent=favorites.has(st.stationuuid)?'♥':'♡';fav.setAttribute('aria-label','Favoritar '+st.name);
        play.onclick=()=>playStation(st);fav.onclick=()=>{if(favorites.has(st.stationuuid))favorites.delete(st.stationuuid);else favorites.add(st.stationuuid);saveFav();render();};card.append(play,info,fav);frag.append(card);
      });list.append(frag);
    }
    async function playStation(st){
      active=st;$('#radio-current-name',root).textContent=st.name;$('#radio-current-meta',root).textContent=[st.state||'Brasil',category(st),st.bitrate?st.bitrate+' kbps':''].filter(Boolean).join(' • ');$('#radio-status',root).textContent='Conectando…';render();
      try{
        audio.pause();audio.src=st.url_resolved||st.url;audio.load();await audio.play();
        $('#radio-status',root).textContent='Ao vivo';$('#radio-toggle',root).textContent='Ⅱ';
        fetch(api+'/url/'+encodeURIComponent(st.stationuuid),{method:'GET',mode:'cors'}).catch(()=>{});
      }catch(e){$('#radio-status',root).textContent='Não foi possível reproduzir';$('#radio-toggle',root).textContent='▶';notify('Esta rádio pode estar fora do ar ou bloquear reprodução no navegador. Tente outra estação.');}
      render();
    }
    async function loadStations(){
      loading=true;$('#radio-status',root).textContent='Atualizando estações…';render();
      try{
        const endpoints=['https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/BR?order=clickcount&reverse=true&limit=300&hidebroken=true','https://nl1.api.radio-browser.info/json/stations/bycountrycodeexact/BR?order=clickcount&reverse=true&limit=300&hidebroken=true'];
        let data=null,lastError=null;
        for(const url of endpoints){try{const response=await fetch(url,{headers:{'Accept':'application/json'}});if(!response.ok)throw Error('HTTP '+response.status);data=await response.json();if(Array.isArray(data)&&data.length)break;}catch(e){lastError=e;}}
        if(!Array.isArray(data)||!data.length)throw lastError||Error('Nenhuma estação retornada');
        const seen=new Set();stations=data.filter(st=>st.stationuuid&&(st.url_resolved||st.url)&&st.lastcheckok!==0&&!seen.has(st.stationuuid)&&seen.add(st.stationuuid)).slice(0,100);
        loading=false;render();$('#radio-status',root).textContent='Selecione uma estação';
      }catch(e){loading=false;list.innerHTML='<div class="radio-loading">Não foi possível carregar as rádios. Verifique sua internet e toque em Atualizar.<br><small>'+escapeHTML(e.message||'Erro de conexão')+'</small></div>';$('#radio-count',root).textContent='Sem conexão';}
    }
    $('#radio-search',root).oninput=e=>{query=e.target.value.trim();render();};
    root.querySelectorAll('[data-radio-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.radioFilter;root.querySelectorAll('[data-radio-filter]').forEach(x=>x.classList.toggle('active',x===b));render();});
    $('#radio-reload',root).onclick=loadStations;
    $('#radio-toggle',root).onclick=()=>{if(!active){if(stations[0])playStation(stations[0]);return;}if(audio.paused)audio.play().then(()=>{$('#radio-status',root).textContent='Ao vivo';$('#radio-toggle',root).textContent='Ⅱ';}).catch(()=>notify('Não foi possível retomar a rádio.'));else audio.pause();};
    $('#radio-stop',root).onclick=()=>{audio.pause();audio.removeAttribute('src');audio.load();clearDoosMediaSession(audio);$('#radio-status',root).textContent='Reprodução parada';$('#radio-toggle',root).textContent='▶';render();};
    audio.onplaying=()=>{$('#radio-status',root).textContent='Ao vivo';$('#radio-toggle',root).textContent='Ⅱ';render();};
    audio.onpause=()=>{$('#radio-toggle',root).textContent='▶';render();};
    audio.onerror=()=>{$('#radio-status',root).textContent='Falha no sinal';$('#radio-toggle',root).textContent='▶';};
    state.windows.get(id).cleanup=()=>{audio.pause();audio.removeAttribute('src');audio.load();clearDoosMediaSession(audio);};
    loadStations();
  }

  function musicApp(root,id){
    let tracks=[],current=-1,shuffle=false,repeat=false,loading=false;
    const MAX_TRACK_SIZE=50*1024*1024;
    root.innerHTML='<div class="music-player spotify-player"><header class="music-topline"><div class="music-brand"><span class="music-brand-mark">♫</span><div><span class="music-kicker">DOOS SOUND</span><h2>Música para acompanhar você</h2></div></div><label class="music-add">＋ Adicionar músicas<input id="music-files" type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" multiple hidden></label></header><div class="music-workspace"><aside class="music-sidebar"><div class="music-side-card"><span class="music-side-icon">⌂</span><strong>Sua biblioteca</strong><small>Suas músicas pessoais</small></div><div class="music-side-note"><span class="music-kicker">DOOS SOUND</span><p>Seu espaço para ouvir suas músicas favoritas.</p><span class="music-side-lock">🔒 Biblioteca privada</span></div></aside><main class="music-main"><section class="music-feature"><div class="music-feature-copy"><span class="music-kicker">SUA COLEÇÃO</span><h3>Suas músicas,<br>do seu jeito.</h3><p>Ouça suas faixas salvas na nuvem em qualquer dispositivo.</p><span id="music-cloud-status" class="music-cloud-status">Conectando à biblioteca…</span></div><div class="music-art" id="music-art"><div class="music-vinyl"><span>✦</span></div><div class="music-equalizer" id="music-equalizer"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div></section><section class="music-library"><div class="music-library-head"><div><span class="music-kicker">NA SUA BIBLIOTECA</span><h3>Suas faixas <small id="music-count">0 músicas</small></h3></div><div class="music-library-actions"><label class="music-search"><span>⌕</span><input id="music-search" type="search" placeholder="Buscar músicas…" autocomplete="off"></label><button id="music-refresh" class="music-refresh" title="Atualizar biblioteca">↻</button></div></div><div class="music-list" id="music-list"><div class="music-empty">♫<strong>Carregando biblioteca…</strong></div></div></section></main></div><footer class="music-playerbar"><div class="music-playing-info"><div class="music-mini-art">♫</div><div><strong id="music-title">Nenhuma faixa selecionada</strong><small id="music-subtitle">Escolha uma música da biblioteca</small></div></div><div class="music-player-center"><div class="music-main-controls"><button id="music-shuffle" title="Aleatório" aria-label="Aleatório">⤨</button><button id="music-prev" title="Anterior">⏮</button><button id="music-play" class="music-play" title="Reproduzir">▶</button><button id="music-next" title="Próxima">⏭</button><button id="music-repeat" title="Repetir" aria-label="Repetir">↻</button></div><div class="music-progress"><span id="music-current-time">0:00</span><input id="music-seek" type="range" min="0" max="1000" value="0" aria-label="Posição da música"><span id="music-duration">0:00</span></div></div><div class="music-volume"><span>◖</span><input id="music-volume" type="range" min="0" max="1" step="0.01" value="0.85" aria-label="Volume"><span>◗</span></div></footer><p class="music-privacy">🔒 Seus arquivos são privados e vinculados à sua conta Doos.</p><audio id="music-audio" preload="metadata"></audio></div>';
    const audio=$('#music-audio',root),list=$('#music-list',root),seek=$('#music-seek',root),status=$('#music-cloud-status',root);
    bindDoosMediaSession(audio,()=>tracks[current]?.name||'Doos Sound',()=>nextTrack(),()=>{if(audio.currentTime>3)audio.currentTime=0;else if(tracks.length)play(current-1);},{artist:'Doos OS • Biblioteca musical',album:'Doos Sound'});
    const fmt=value=>{if(!Number.isFinite(value))return '0:00';const n=Math.max(0,Math.floor(value));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
    function cleanup(){audio.pause();audio.removeAttribute('src');audio.load();clearDoosMediaSession(audio);}
    state.windows.get(id).cleanup=cleanup;
    function draw(){
      list.replaceChildren();
      $('#music-count',root).textContent=tracks.length+' '+(tracks.length===1?'música':'músicas');
      const query=($('#music-search',root)?.value||'').trim().toLocaleLowerCase('pt-BR');
      const visible=tracks.map((track,index)=>({track,index})).filter(x=>x.track.name.toLocaleLowerCase('pt-BR').includes(query));
      if(!tracks.length){const empty=document.createElement('div');empty.className='music-empty';empty.innerHTML='♫<strong>Sua biblioteca está vazia</strong><span>Use “Adicionar músicas” para enviar suas faixas.</span>';list.append(empty);return;}
      if(!visible.length){const empty=document.createElement('div');empty.className='music-empty';empty.innerHTML='⌕<strong>Nenhuma música encontrada</strong><span>Tente outro nome ou termo de busca.</span>';list.append(empty);return;}
      visible.forEach(({track:t,index:i})=>{
        const row=document.createElement('div');row.className='music-track'+(i===current?' active':'');
        const playButton=document.createElement('button');playButton.type='button';playButton.className='music-track-play';playButton.setAttribute('aria-label','Reproduzir '+t.name);
        const cover=document.createElement('span');cover.className='music-track-cover';cover.textContent='♫';if(t.cover_url)cover.style.backgroundImage='url("'+t.cover_url+'")';
        const num=document.createElement('span');num.className='music-track-num';num.textContent=i===current&&!audio.paused?'♫':String(i+1).padStart(2,'0');
        const name=document.createElement('strong');name.textContent=t.name.replace(/\\.[^.]+$/,'');
        const tag=document.createElement('small');tag.textContent=i===current&&!audio.paused?'TOCANDO AGORA':(t.size_bytes/1048576).toFixed(1)+' MB';
        playButton.append(cover,num,name,tag);playButton.onclick=()=>play(i);
        const actions=document.createElement('div');actions.className='music-track-actions';
        const edit=document.createElement('button');edit.type='button';edit.className='music-edit';edit.textContent='✎';edit.title='Editar nome da música';edit.setAttribute('aria-label','Editar nome de '+t.name);edit.onclick=()=>renameTrack(t);
        const coverEdit=document.createElement('button');coverEdit.type='button';coverEdit.className='music-edit';coverEdit.textContent='▧';coverEdit.title='Adicionar ou trocar capa';coverEdit.setAttribute('aria-label','Adicionar ou trocar capa de '+t.name);coverEdit.onclick=()=>chooseCover(t);
        const remove=document.createElement('button');remove.type='button';remove.className='music-clear';remove.textContent='•••';remove.title='Excluir música';remove.setAttribute('aria-label','Excluir '+t.name);remove.onclick=()=>removeTrack(t);
        actions.append(coverEdit,edit,remove);row.append(playButton,actions);list.append(row);
      });
    }
    async function play(index){
      if(!tracks.length)return notify('Sua biblioteca está vazia.');
      current=(index+tracks.length)%tracks.length;
      status.textContent='Preparando reprodução segura…';
      const {data,error}=await state.supabase.storage.from('doos-music').createSignedUrl(tracks[current].storage_path,3600);
      if(error){status.textContent='Não foi possível abrir a faixa.';return notify(error.message);}
      audio.src=data.signedUrl;audio.load();
      $('#music-title',root).textContent=tracks[current].name.replace(/\\.[^.]+$/,'');
      applyCurrentCover(tracks[current]);
      $('#music-subtitle',root).textContent='Faixa '+(current+1)+' de '+tracks.length+' • Biblioteca na nuvem';
      $('#music-art',root).classList.add('playing');
      audio.play().then(()=>{status.textContent='Biblioteca conectada • reprodução pela nuvem';}).catch(()=>notify('O navegador bloqueou a reprodução. Toque em reproduzir.'));
      draw();
    }
    async function loadTracks(){
      if(!state.supabase||!state.session){status.textContent='Entre na sua conta Doos para acessar sua biblioteca na nuvem.';tracks=[];draw();return;}
      status.textContent='Carregando suas músicas…';
      const {data,error}=await state.supabase.from('doos_music_tracks').select('*').order('created_at',{ascending:true});
      if(error){status.textContent='Biblioteca ainda não configurada. Execute supabase/music-library.sql no Supabase.';tracks=[];draw();return;}
      const playingId=current>=0?tracks[current]?.id:null;
      tracks=await Promise.all((data||[]).map(async track=>{if(!track.cover_path)return {...track,cover_url:''};const {data:cover}=await state.supabase.storage.from('doos-music-covers').createSignedUrl(track.cover_path,3600);return {...track,cover_url:cover?.signedUrl||''};}));current=playingId?tracks.findIndex(t=>t.id===playingId):-1;
      status.textContent='Biblioteca conectada • capas privadas';
      draw();
    }
    $('#music-files',root).onchange=async e=>{
      const files=[...e.target.files];e.target.value='';
      if(!files.length||loading)return;
      if(!state.supabase||!state.session)return notify('Entre na sua conta Doos para enviar músicas.');
      loading=true;let sent=0,failed=0;
      for(const file of files){
        if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(file.name)){failed++;continue;}
        if(file.size===0||file.size>MAX_TRACK_SIZE){notify(file.name+' ignorada: limite de 50 MB por música.');failed++;continue;}
        const trackId=crypto.randomUUID(),ext=(file.name.match(/\.([a-z0-9]{2,5})$/i)||[])[1]||'audio';
        const path=state.session.user.id+'/'+trackId+'.'+ext.toLowerCase();
        status.textContent='Enviando '+file.name+' ('+(sent+1)+' de '+files.length+')…';
        const {error:uploadError}=await state.supabase.storage.from('doos-music').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
        if(uploadError){failed++;notify('Falha ao enviar '+file.name+': '+uploadError.message);continue;}
        const {error:rowError}=await state.supabase.from('doos_music_tracks').insert({id:trackId,owner_id:state.session.user.id,name:file.name,mime_type:file.type||'application/octet-stream',size_bytes:file.size,storage_path:path});
        if(rowError){await state.supabase.storage.from('doos-music').remove([path]);failed++;notify('Falha ao salvar '+file.name+': '+rowError.message);continue;}
        sent++;
      }
      loading=false;await loadTracks();
      if(sent)notify(sent+' música(s) enviada(s) para a nuvem.');
      if(failed)status.textContent+=' • '+failed+' arquivo(s) não enviado(s)';
    };
    async function chooseCover(track){
      const picker=document.createElement('input');picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.click();
      picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)return notify('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
        const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp' })[file.type];
        const path=state.session.user.id+'/'+track.id+'.'+ext;
        const {error:uploadError}=await state.supabase.storage.from('doos-music-covers').upload(path,file,{upsert:true,contentType:file.type});
        if(uploadError)return notify('Não foi possível enviar a capa: '+uploadError.message);
        const {error}=await state.supabase.from('doos_music_tracks').update({cover_path:path}).eq('id',track.id);
        if(error)return notify('Imagem enviada, mas não foi possível vincular a capa. Execute o SQL atualizado no Supabase: '+error.message);
        track.cover_path=path;const {data}=await state.supabase.storage.from('doos-music-covers').createSignedUrl(path,3600);track.cover_url=data?.signedUrl||'';
        if(tracks[current]?.id===track.id)applyCurrentCover(track);
        draw();notify('Capa da música atualizada.');
      };
    }
    function applyCurrentCover(track){
      const art=$('#music-art',root),mini=$('.music-mini-art',root);
      [art,mini].forEach(el=>{if(!el)return;el.style.backgroundImage=track.cover_url?'url("'+track.cover_url+'")':'';el.classList.toggle('has-cover',!!track.cover_url);});
    }
    async function renameTrack(track){
      const currentName=track.name.replace(/\\.[^.]+$/,'');
      const nextName=prompt('Digite o nome que deseja mostrar para esta música:',currentName);
      if(nextName===null)return;
      const clean=nextName.trim();
      if(!clean)return notify('O nome da música não pode ficar vazio.');
      const {error}=await state.supabase.from('doos_music_tracks').update({name:clean}).eq('id',track.id);
      if(error)return notify('Não foi possível salvar o nome. A atualização da biblioteca pode precisar ser habilitada no Supabase: '+error.message);
      track.name=clean;
      if(tracks[current]?.id===track.id)$('#music-title',root).textContent=clean;
      draw();notify('Nome da música atualizado.');
    }
    async function removeTrack(track){
      if(!confirm('Excluir “'+track.name+'” da biblioteca na nuvem? Essa ação também remove o arquivo do servidor.'))return;
      const {error:storageError}=await state.supabase.storage.from('doos-music').remove([track.storage_path]);
      if(storageError)return notify('Não foi possível excluir o arquivo: '+storageError.message);
      const {error}=await state.supabase.from('doos_music_tracks').delete().eq('id',track.id);
      if(error)return notify('Arquivo removido, mas não foi possível atualizar a lista: '+error.message);
      if(current>=0&&tracks[current]?.id===track.id){audio.pause();audio.removeAttribute('src');audio.load();current=-1;$('#music-title',root).textContent='Nenhuma faixa selecionada';$('#music-subtitle',root).textContent='Escolha outra música da biblioteca';}
      await loadTracks();notify('Música excluída da nuvem.');
    }
    $('#music-play',root).onclick=()=>{if(!tracks.length)return notify('Adicione músicas primeiro.');if(audio.paused){if(current<0)play(0);else audio.play().catch(()=>notify('Não foi possível iniciar a reprodução.'));}else audio.pause();};
    $('#music-prev',root).onclick=()=>{if(audio.currentTime>3)audio.currentTime=0;else if(tracks.length)play(current-1);};
    $('#music-next',root).onclick=()=>nextTrack();
    $('#music-shuffle',root).onclick=()=>{shuffle=!shuffle;$('#music-shuffle',root).classList.toggle('enabled',shuffle);};
    $('#music-repeat',root).onclick=()=>{repeat=!repeat;$('#music-repeat',root).classList.toggle('enabled',repeat);};
    $('#music-search',root).oninput=draw;
    $('#music-refresh',root).onclick=loadTracks;
    function nextTrack(){if(!tracks.length)return;if(shuffle&&tracks.length>1){let n=current;while(n===current)n=Math.floor(Math.random()*tracks.length);play(n);}else if(current<tracks.length-1)play(current+1);else if(repeat)play(0);else{audio.pause();audio.currentTime=0;}}
    audio.onended=()=>{if(repeat)audio.currentTime=0;else nextTrack();};
    audio.onplay=()=>{$('#music-play',root).textContent='Ⅱ';$('#music-art',root).classList.add('playing');draw();};
    audio.onpause=()=>{$('#music-play',root).textContent='▶';$('#music-art',root).classList.remove('playing');draw();};
    audio.ontimeupdate=()=>{if(!audio.duration)return;seek.value=String(Math.round(audio.currentTime/audio.duration*1000));$('#music-current-time',root).textContent=fmt(audio.currentTime);$('#music-duration',root).textContent=fmt(audio.duration);};
    audio.onloadedmetadata=()=>{$('#music-duration',root).textContent=fmt(audio.duration);};
    seek.oninput=()=>{if(audio.duration)audio.currentTime=(Number(seek.value)/1000)*audio.duration;};
    $('#music-volume',root).oninput=e=>{audio.volume=Number(e.target.value);};
    audio.volume=.85;draw();loadTracks();
  }
  async function notificationsApp(root){
    let items=await readMeta('notification-items',[]);
    root.innerHTML='<div class="toolbar"><button id="notif-read">Marcar todas como lidas</button><button id="notif-clear" class="danger">Limpar histórico</button></div><div id="notif-list" class="notification-list"></div><p class="muted">Notificações do próprio Doos, armazenadas neste dispositivo.</p>';
    function draw(){const list=$('#notif-list',root);list.replaceChildren();if(!items.length){list.textContent='Você está em dia. Nenhuma notificação.';return;}items.forEach(n=>{const card=document.createElement('article');card.className='notification-card'+(n.read?' read':'');const title=document.createElement('strong');title.textContent=n.title;const msg=document.createElement('p');msg.textContent=n.message;const time=document.createElement('small');time.textContent=new Date(n.time).toLocaleString('pt-BR');const mark=document.createElement('button');mark.textContent=n.read?'Lida':'Marcar lida';mark.onclick=async()=>{n.read=true;await writeMeta('notification-items',items);draw();};card.append(title,msg,time,mark);list.append(card);});}
    $('#notif-read',root).onclick=async()=>{items.forEach(n=>n.read=true);await writeMeta('notification-items',items);draw();};$('#notif-clear',root).onclick=async()=>{if(confirm('Limpar todas as notificações?')){items=[];await writeMeta('notification-items',items);draw();}};draw();
  }

  async function doosAI(root,id){
    const endpointKey='doos_ai_endpoint_v2';
    const defaultEndpoint='https://doos-ai-api.vercel.app/api/chat';
    let endpoint=localStorage.getItem(endpointKey)||defaultEndpoint;
    let history=await readMeta('doos-ai-history',[]);
    let busy=false;
    root.innerHTML='<div class="ai-shell"><header class="ai-head"><div class="ai-orb">✦</div><div class="ai-heading"><strong>DOOS AI</strong><small>Assistente pessoal do sistema</small></div><span class="ai-mode" id="ai-mode">◉ HÍBRIDO • pronto</span><button id="ai-settings" title="Configurar conexão">⚙</button></header><div class="ai-capabilities"><span>✦ Híbrido</span><span>⌁ Ações locais</span><span>◉ Privacidade</span></div><section id="ai-messages" class="ai-messages" aria-live="polite"></section><div class="ai-suggestions"><button data-prompt="O que você consegue fazer no Doos?">O que você faz?</button><button data-prompt="Liste minhas tarefas pendentes.">Minhas tarefas</button><button data-prompt="Me ajude a organizar meu dia.">Organizar meu dia</button><button data-prompt="Explique como funciona o modo híbrido.">Modo híbrido</button></div><form id="ai-form" class="ai-compose"><button type="button" id="ai-mic" title="Falar">🎙</button><textarea id="ai-input" rows="1" maxlength="4000" placeholder="Converse com o Doos AI…" required></textarea><button class="primary" id="ai-send">➤</button></form><p class="ai-foot">Híbrido: ações locais no Doos + inteligência online quando conectada. Perguntas são enviadas ao serviço Doos AI.</p></div>';
    const messages=$('#ai-messages',root);
    function addMessage(role,content,save=true){const item=document.createElement('article');item.className='ai-message '+role;const label=document.createElement('small');label.textContent=role==='user'?'VOCÊ':'DOOS AI';const text=document.createElement('p');text.textContent=content;item.append(label,text);messages.append(item);messages.scrollTop=messages.scrollHeight;if(save){history.push({role,content});history=history.slice(-24);writeMeta('doos-ai-history',history).catch(()=>{});}}
    function paintHistory(){messages.replaceChildren();if(!history.length){addMessage('assistant','Olá! Sou o Doos AI. Posso conversar, ajudar com tarefas e abrir aplicativos. Se a internet cair, continuo funcionando no modo local.',false);return;}history.forEach(m=>addMessage(m.role,m.content,false));}
    function setMode(text){$('#ai-mode',root).textContent=text;}
    async function localAgent(text){
      const q=text.toLowerCase().trim();
      const appMap=[['calculadora','calculator'],['arquivos','explorer'],['explorador','explorer'],['notas','notepad'],['bloco de notas','notepad'],['tarefas','tasks'],['calendário','calendar'],['agenda','calendar'],['contatos','contacts'],['galeria','gallery'],['música','music'],['cofre','vault'],['planilha','spreadsheet'],['pdf','pdf'],['terminal','terminal'],['notificações','notifications'],['diagnóstico','diagnostics']];
      const openMatch=q.match(/(?:abrir|abra|iniciar|inicie|mostrar|mostre)\\s+(?:o\\s+|a\\s+)?(.+)/);
      if(openMatch){const found=appMap.find(([label])=>openMatch[1].includes(label));if(found){openApp(found[1]);return 'Abrindo '+found[0]+'.';}}

      const createMatch=text.match(/^(?:criar|adicionar|incluir)\\s+(?:uma?\\s+)?tarefa(?:\\s*[:—-]\\s*|\\s+)(.+)$/i);
      if(createMatch){const taskText=createMatch[1].trim();if(taskText.length<2)return 'Escreva o que devo adicionar. Exemplo: criar tarefa: pagar a conta de luz.';await put('tasks',{id:uid(),text:taskText,done:false,created:Date.now()});notifyCenter('Tarefa adicionada','A tarefa "'+taskText+'" foi salva.');return 'Pronto! Adicionei a tarefa: '+taskText+'.';}

      const completeMatch=text.match(/^(?:concluir|finalizar|marcar como conclu[ií]da?)\\s+(?:a\\s+)?tarefa(?:\\s*[:—-]\\s*|\\s+)(.+)$/i);
      if(completeMatch){const term=completeMatch[1].trim().toLowerCase();const pending=(await all('tasks')).filter(t=>!t.done);const match=pending.find(t=>t.text.toLowerCase()===term)||pending.find(t=>t.text.toLowerCase().includes(term));if(!match)return 'Não encontrei uma tarefa pendente com esse texto. Peça para listar suas tarefas para conferir o nome.';await put('tasks',{...match,done:true});notifyCenter('Tarefa concluída','"' + match.text + '" foi marcada como concluída.');return 'Tarefa concluída: '+match.text+'.';}

      if((q.includes('listar')&&q.includes('tarefa'))||q.includes('minhas tarefas')){const list=(await all('tasks')).filter(t=>!t.done);return list.length?'Você tem '+list.length+' tarefa(s) pendente(s):\\n'+list.slice(0,12).map((t,i)=>(i+1)+'. '+t.text).join('\\n'):'Você não tem tarefas pendentes.';}

      if(q.includes('buscar arquivo')||q.includes('procurar arquivo')||q.includes('pesquisar nos arquivos')){const list=(await all('files')).filter(x=>x.type==='file');const term=q.replace(/.*(?:chamado|nome|arquivo|por)\\s+/,'').replace(/[?!.]/g,'').trim();const matches=list.filter(x=>x.name.toLowerCase().includes(term)||(typeof x.content==='string'&&x.content.toLowerCase().includes(term)));return matches.length?'Encontrei '+matches.length+' arquivo(s):\\n'+matches.slice(0,8).map(x=>'• '+x.name).join('\\n'):'Não encontrei arquivos correspondentes. Só consigo pesquisar o conteúdo de arquivos de texto armazenados no Doos.';}

      if(q.startsWith('calcular ')){try{return 'Resultado: '+evaluateMath(text.slice(9));}catch{return 'Não consegui interpretar essa conta. Exemplo: calcular 25 * 4 + 10';}}
      if(q.includes('o que você consegue')||q.includes('o que voce consegue')||q.includes('o que você faz'))return 'Posso abrir aplicativos, criar e concluir tarefas, consultar sua lista de tarefas, pesquisar nomes e conteúdo de arquivos de texto e fazer cálculos. Online, também respondo perguntas e ajudo a planejar. Não executo comandos arbitrários nem ações destrutivas.';
      if(q.includes('modo híbrido')||q.includes('modo hibrido'))return 'O modo híbrido combina ações locais, que funcionam sem internet e mantêm seus dados no navegador, com respostas online por uma API protegida. Comandos reconhecidos são executados localmente; perguntas gerais seguem para a IA online. Se a conexão falhar, uso os recursos locais.';
      if(q.includes('organizar meu dia')){const tasks=(await all('tasks')).filter(t=>!t.done);const events=await readMeta('calendar-events',[]);const today=new Date().toISOString().slice(0,10);const todays=events.filter(e=>e.date===today);return 'Resumo local de hoje:\\n• '+tasks.length+' tarefa(s) pendente(s)\\n• '+todays.length+' compromisso(s) no calendário'+(todays.length?'\\n'+todays.map(e=>(e.time?e.time+' — ':'')+e.title).join('\\n'):'')+'\\n\\nPosso ajudar a montar uma ordem de prioridades.';}
      return 'Estou no modo local, sem acesso ao modelo online neste momento. Posso abrir aplicativos, gerenciar tarefas, pesquisar arquivos de texto e fazer cálculos.';
    }
    function isLocalCommand(text){
      const q=text.trim();
      return /^(?:abrir|abra|iniciar|inicie|mostrar|mostre)\\s+/i.test(q)
        || /^(?:criar|adicionar|incluir)\\s+(?:uma?\\s+)?tarefa(?:\\s*[:—-]|\\s+)/i.test(q)
        || /^(?:concluir|finalizar|marcar como conclu[ií]da?)\\s+(?:a\\s+)?tarefa(?:\\s*[:—-]|\\s+)/i.test(q)
        || /^(?:calcular\\s+)/i.test(q)
        || /(?:minhas tarefas|listar tarefas|buscar arquivo|procurar arquivo|pesquisar nos arquivos|organizar meu dia)/i.test(q);
    }
    async function onlineAgent(){
      const recent=history.slice(-12);
      const context='Sistema: Doos OS. Aplicativos disponíveis: '+Object.keys(apps).join(', ')+'. Perfil: '+(state.user||'Usuário')+'. Não incluir dados privados automaticamente.';
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),60000);
      try{
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({messages:recent,context}),signal:controller.signal,cache:'no-store'});
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw Error(data.error||('Serviço Doos AI respondeu com HTTP '+response.status+'.'));
        if(typeof data.text!=='string'||!data.text.trim())throw Error('A IA não retornou uma resposta.');
        return data.text;
      }catch(error){
        if(error.name==='AbortError')throw Error('O serviço online demorou mais de 60 segundos para responder.');
        throw error;
      }finally{clearTimeout(timeout);}
    }
    async function send(text){
      if(busy||!text.trim())return;busy=true;$('#ai-send',root).disabled=true;$('#ai-input',root).value='';addMessage('user',text);
      const status=document.createElement('div');status.className='ai-thinking';status.textContent='Doos AI está pensando…';messages.append(status);messages.scrollTop=messages.scrollHeight;
      try{
        if(isLocalCommand(text)){setMode('⌁ HÍBRIDO • ação local');const answer=await localAgent(text);status.remove();addMessage('assistant',answer);return;}
        if(navigator.onLine){
          try{setMode('◉ HÍBRIDO • IA online');status.textContent='Consultando a IA online…';const answer=await onlineAgent();status.remove();addMessage('assistant',answer);return;}
          catch(error){setMode('⚠ HÍBRIDO • contingência local');status.remove();addMessage('assistant','Não consegui acessar a IA online: '+error.message+'\n\nVou tentar ajudar com os recursos locais.');}
        }else{setMode('● HÍBRIDO • offline');status.remove();addMessage('assistant','Você está sem conexão com a internet. Vou tentar ajudar com os recursos locais.');}
        const answer=await localAgent(text);if(status.isConnected)status.remove();addMessage('assistant',answer);
      }catch(error){status.remove();setMode('⚠ HÍBRIDO • erro');addMessage('assistant','Não consegui concluir: '+error.message);}
      finally{busy=false;$('#ai-send',root).disabled=false;$('#ai-input',root).focus();}
    }
    $('#ai-form',root).onsubmit=e=>{e.preventDefault();send($('#ai-input',root).value);};
    root.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>send(b.dataset.prompt));
    $('#ai-settings',root).onclick=()=>{const next=prompt('URL do serviço Doos AI (API Vercel):',endpoint);if(next===null)return;try{const u=new URL(next);if(u.protocol!=='https:')throw Error();endpoint=u.toString();localStorage.setItem(endpointKey,endpoint);notify('Endereço do serviço salvo neste navegador.');}catch{notify('Informe uma URL HTTPS válida.');}};
    $('#ai-mic',root).onclick=()=>{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){notify('Reconhecimento de voz não disponível neste navegador.');return;}const rec=new Speech();rec.lang='pt-BR';rec.onresult=e=>{$('#ai-input',root).value=e.results[0][0].transcript;};rec.onerror=()=>notify('Não foi possível reconhecer a voz.');rec.start();};
    paintHistory();
  }

  function gamesApp(root,id){
    root.innerHTML=`<div class="arcade-shell">
      <div class="arcade-head"><div><span class="arcade-kicker">DOOS OS • GAME CENTER</span><h2>Doos Arcade</h2><p>Jogos leves, rápidos e totalmente locais</p></div><div class="arcade-score"><small>SESSÃO</small><strong id="arcade-total">0</strong><small>pontos</small></div></div>
      <nav class="arcade-tabs"><button data-game="memory" class="active">🧠 Memória</button><button data-game="tictactoe">⭕ Jogo da velha</button><button data-game="snake">🐍 Snake</button></nav>
      <section id="arcade-stage" class="arcade-stage"></section>
      <p class="arcade-note">◆ Sem anúncios • Sem cadastro • Recordes salvos neste dispositivo</p>
    </div>`;
    let total=Number(localStorage.getItem('doos_arcade_score')||0),cleanup=()=>{};
    const stage=$('#arcade-stage',root),score=$('#arcade-total',root);score.textContent=total;
    function award(n){total+=n;score.textContent=total;localStorage.setItem('doos_arcade_score',String(total));}
    function select(name){cleanup();cleanup=()=>{};root.querySelectorAll('[data-game]').forEach(b=>b.classList.toggle('active',b.dataset.game===name));if(name==='memory')memory();if(name==='tictactoe')tic();if(name==='snake')snake();}
    function memory(){
      const symbols=['✦','◈','⬡','⚡','☾','❖','✿','◎'];let deck=[...symbols,...symbols].sort(()=>Math.random()-.5),open=[],matched=new Set(),moves=0,locked=false;
      stage.innerHTML='<div class="game-toolbar"><div><strong>Memória neural</strong><small>Encontre os 8 pares</small></div><span id="mem-moves">0 jogadas</span><button id="mem-reset">Reiniciar</button></div><div class="memory-grid">'+deck.map((_,i)=>'<button class="memory-card" data-card="'+i+'" aria-label="Carta fechada">?</button>').join('')+'</div><p class="game-help">Dica: memorize as posições e encontre os pares.</p>';
      const movesEl=$('#mem-moves',stage);
      stage.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{const i=+b.dataset.card;if(locked||matched.has(i)||open.includes(i))return;b.textContent=deck[i];b.classList.add('revealed');open.push(i);if(open.length===2){moves++;movesEl.textContent=moves+' jogadas';if(deck[open[0]]===deck[open[1]]){open.forEach(n=>{matched.add(n);stage.querySelector('[data-card="'+n+'"]').classList.add('matched');});open=[];award(10);if(matched.size===16){award(Math.max(10,100-moves));notify('Memória concluída! Pontos extras: '+Math.max(10,100-moves));}}else{locked=true;const pair=[...open];setTimeout(()=>{pair.forEach(n=>{const c=stage.querySelector('[data-card="'+n+'"]');if(c){c.textContent='?';c.classList.remove('revealed');}});open=[];locked=false;},650);}}});
      $('#mem-reset',stage).onclick=memory;
    }
    function tic(){
      let board=Array(9).fill(''),turn='X',done=false;const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      stage.innerHTML='<div class="game-toolbar"><div><strong>Jogo da velha</strong><small>Você é X • computador é O</small></div><span id="tic-status">Sua vez</span><button id="tic-reset">Nova partida</button></div><div class="tic-board">'+board.map((_,i)=>'<button data-cell="'+i+'"></button>').join('')+'</div><p class="game-help">Vença o computador formando uma linha de três símbolos.</p>';
      const status=$('#tic-status',stage);
      function winner(){for(const line of wins){const [a,b,c]=line;if(board[a]&&board[a]===board[b]&&board[b]===board[c])return board[a];}return board.every(Boolean)?'draw':null;}
      function draw(){board.forEach((v,i)=>{const b=stage.querySelector('[data-cell="'+i+'"]');b.textContent=v;b.className=v?'mark-'+v.toLowerCase():'';b.disabled=!!v||done;});}
      function finish(){const w=winner();if(!w)return false;done=true;status.textContent=w==='X'?'Você venceu!':w==='O'?'Computador venceu':'Empate';if(w==='X')award(30);draw();return true;}
      function computer(){const free=board.map((v,i)=>v?null:i).filter(v=>v!==null);if(!free.length)return;const choice=free.find(i=>{board[i]='O';const win=winner()==='O';board[i]='';return win;})??free.find(i=>{board[i]='X';const block=winner()==='X';board[i]='';return block;})??(board[4]===''&&free.includes(4)?4:free[Math.floor(Math.random()*free.length)]);board[choice]='O';draw();finish();}
      stage.querySelectorAll('[data-cell]').forEach(b=>b.onclick=()=>{const i=+b.dataset.cell;if(done||board[i])return;board[i]='X';draw();if(!finish()){computer();if(!done)status.textContent='Sua vez';}});
      $('#tic-reset',stage).onclick=tic;draw();
    }
    function snake(){
      stage.innerHTML='<div class="game-toolbar"><div><strong>Snake cyber</strong><small>Use as setas ou WASD • Espaço pausa</small></div><span id="snake-score">0 pontos</span><button id="snake-start">Iniciar</button></div><canvas id="snake-canvas" width="480" height="360" class="snake-canvas" aria-label="Tabuleiro do Snake"></canvas><p class="game-help">Colete os núcleos luminosos e não bata nas paredes ou em si mesmo.</p><div class="snake-mobile"><button data-dir="up">↑</button><div><button data-dir="left">←</button><button data-dir="down">↓</button><button data-dir="right">→</button></div></div>';
      const canvas=$('#snake-canvas',stage),ctx=canvas.getContext('2d'),cell=20,cols=24,rows=18;let body,dir,next,food,points,timer,paused=true,ended=false;
      function reset(){clearInterval(timer);body=[{x:8,y:9},{x:7,y:9},{x:6,y:9}];dir={x:1,y:0};next=dir;food={x:16,y:9};points=0;paused=true;ended=false;$('#snake-score',stage).textContent='0 pontos';$('#snake-start',stage).textContent='Iniciar';paint();}
      function paint(){ctx.fillStyle='#071426';ctx.fillRect(0,0,480,360);ctx.strokeStyle='#16324a';for(let x=0;x<=cols;x++){ctx.beginPath();ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,360);ctx.stroke();}for(let y=0;y<=rows;y++){ctx.beginPath();ctx.moveTo(0,y*cell);ctx.lineTo(480,y*cell);ctx.stroke();}ctx.fillStyle='#ff73c8';ctx.shadowColor='#ff73c8';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(food.x*cell+10,food.y*cell+10,7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=12;body.forEach((p,i)=>{ctx.fillStyle=i?'#28a9c9':'#78f3ff';ctx.shadowColor=ctx.fillStyle;ctx.fillRect(p.x*cell+2,p.y*cell+2,16,16);});ctx.shadowBlur=0;if(paused){ctx.fillStyle='#d9f7ff';ctx.font='bold 18px system-ui';ctx.textAlign='center';ctx.fillText(ended?'FIM DE JOGO':'PRONTO PARA JOGAR',240,190);}}
      function tick(){dir=next;const head={x:body[0].x+dir.x,y:body[0].y+dir.y};if(head.x<0||head.y<0||head.x>=cols||head.y>=rows||body.some(p=>p.x===head.x&&p.y===head.y)){clearInterval(timer);paused=true;ended=true;paint();notify('Snake: '+points+' pontos.');return;}body.unshift(head);if(head.x===food.x&&head.y===food.y){points+=10;$('#snake-score',stage).textContent=points+' pontos';award(10);food={x:Math.floor(Math.random()*cols),y:Math.floor(Math.random()*rows)};}else body.pop();paint();}
      function setDir(x,y){if(x!==-dir.x||y!==-dir.y)next={x,y};}
      function key(e){const k=e.key.toLowerCase();const map={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};if(map[k]){e.preventDefault();setDir(...map[k]);}if(k===' '){e.preventDefault();toggle();}}
      function toggle(){if(ended){reset();}if(paused){paused=false;$('#snake-start',stage).textContent='Pausar';timer=setInterval(tick,125);}else{paused=true;clearInterval(timer);$('#snake-start',stage).textContent='Continuar';paint();}}
      document.addEventListener('keydown',key);stage.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>{const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[b.dataset.dir];setDir(...d);});$('#snake-start',stage).onclick=toggle;reset();cleanup=()=>{clearInterval(timer);document.removeEventListener('keydown',key);};
    }
    root.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>select(b.dataset.game));select('memory');state.windows.get(id).cleanup=()=>cleanup();
  }


  function browserApp(root,id){
    const saved=JSON.parse(localStorage.getItem('doos_browser_tabs')||'[]');
    let tabs=saved.length?saved:[{id:uid(),title:'Nova aba',url:'https://www.google.com/webhp?igu=1'}],active=tabs[0].id;
    root.innerHTML='<div class="browser-shell"><div class="browser-tabs" id="browser-tabs"></div><form class="browser-toolbar" id="browser-form"><button type="button" id="browser-back" title="Voltar">←</button><button type="button" id="browser-forward" title="Avançar">→</button><button type="button" id="browser-reload" title="Recarregar">↻</button><input id="browser-url" aria-label="Endereço ou pesquisa" placeholder="Digite um endereço ou pesquise"><button class="primary">Ir</button><button type="button" id="browser-external">↗</button></form><div class="browser-frame-wrap"><iframe id="browser-frame" title="Navegação web" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads"></iframe><div id="browser-blocked" class="browser-blocked" hidden>Este site não permite ser exibido dentro de outro aplicativo.<br><button id="browser-open-external">Abrir em nova aba</button></div></div><div class="browser-foot"><span id="browser-status">Navegação protegida pelo navegador</span><button id="browser-favorite">☆ Favoritar</button><button id="browser-favorites">Favoritos</button><button id="browser-history">Histórico</button></div></div>';
    const $r=q=>root.querySelector(q),frame=$r('#browser-frame'),urlInput=$r('#browser-url');
    function persist(){localStorage.setItem('doos_browser_tabs',JSON.stringify(tabs));}
    function normalize(v){v=v.trim();if(!v)return 'https://www.google.com';if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)){if(v.includes('.')&&!v.includes(' '))v='https://'+v;else v='https://www.google.com/search?q='+encodeURIComponent(v);}return v;}
    function current(){return tabs.find(t=>t.id===active);}
    function renderTabs(){const box=$r('#browser-tabs');box.innerHTML=tabs.map(t=>'<button class="browser-tab '+(t.id===active?'active':'')+'" data-tab="'+t.id+'">'+escapeHTML(t.title||'Aba')+' ×</button>').join('')+'<button id="browser-new-tab">＋</button>';box.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{active=b.dataset.tab;loadCurrent();renderTabs();});$r('#browser-new-tab').onclick=()=>{const t={id:uid(),title:'Nova aba',url:'https://www.google.com/webhp?igu=1'};tabs.push(t);active=t.id;persist();renderTabs();loadCurrent();};}
    function loadCurrent(){const t=current();if(!t)return;urlInput.value=t.url;frame.src=t.url;$r('#browser-blocked').hidden=true;$r('#browser-status').textContent='Se a página não carregar, abra em nova aba.';}
    $r('#browser-form').onsubmit=e=>{e.preventDefault();const t=current();t.url=normalize(urlInput.value);t.title=new URL(t.url).hostname;persist();loadCurrent();renderTabs();};
    $r('#browser-external').onclick=()=>window.open(current().url,'_blank','noopener');
    $r('#browser-open-external').onclick=()=>window.open(current().url,'_blank','noopener');
    $r('#browser-reload').onclick=()=>{try{frame.contentWindow.location.reload();}catch{loadCurrent();}};
    $r('#browser-back').onclick=()=>{try{frame.contentWindow.history.back();}catch{notify('Use a navegação do site ou abra em nova aba.');}};
    $r('#browser-forward').onclick=()=>{try{frame.contentWindow.history.forward();}catch{}};
    $r('#browser-favorite').onclick=()=>{const f=JSON.parse(localStorage.getItem('doos_browser_favorites')||'[]');if(!f.some(x=>x.url===current().url)){f.push({title:current().title,url:current().url});localStorage.setItem('doos_browser_favorites',JSON.stringify(f));notify('Favorito salvo.');}};
    $r('#browser-favorites').onclick=()=>{const f=JSON.parse(localStorage.getItem('doos_browser_favorites')||'[]');const v=prompt('Favoritos:\n'+f.map((x,i)=>(i+1)+'. '+x.title+' — '+x.url).join('\n')+'\n\nDigite o número para abrir:');const item=f[Number(v)-1];if(item){current().url=item.url;current().title=item.title;persist();loadCurrent();}};
    $r('#browser-history').onclick=()=>{const hist=JSON.parse(localStorage.getItem('doos_browser_history')||'[]');alert('Histórico recente:\n'+hist.slice(-30).reverse().map(x=>x.title+' — '+x.url).join('\n'));};
    frame.addEventListener('load',()=>{const t=current();if(!t)return;try{const title=frame.contentDocument.title;if(title)t.title=title;}catch{}const hist=JSON.parse(localStorage.getItem('doos_browser_history')||'[]');if(!hist.length||hist[hist.length-1].url!==t.url){hist.push({title:t.title,url:t.url,at:Date.now()});localStorage.setItem('doos_browser_history',JSON.stringify(hist.slice(-200)));}persist();renderTabs();});
    renderTabs();loadCurrent();state.windows.get(id).cleanup=()=>{persist();};
  }
  async function officeApp(root){
    root.innerHTML='<div class="office-home"><div class="office-hero"><div class="office-logo">DOOS <b>OFFICE</b></div><h2>Seu espaço de produtividade</h2><p>Editor próprio do Doos. Crie documentos, planilhas e apresentações e salve tudo no Explorador, com sincronização pela nuvem.</p></div><div class="office-app-grid"><button data-create="document"><span>W</span><strong>Documentos</strong><small>Textos e formatação</small></button><button data-create="sheet"><span>E</span><strong>Planilhas</strong><small>Tabelas e cálculos em CSV</small></button><button data-create="slides"><span>P</span><strong>Apresentações</strong><small>Slides editáveis</small></button></div><div class="office-note"><strong>Arquivos do Doos Office</strong><div id="office-recent">Carregando arquivos...</div></div></div>';
    root.querySelectorAll('[data-create]').forEach(b=>b.onclick=()=>createOfficeFile(b.dataset.create));
    async function createOfficeFile(type){
      const name=prompt('Nome do arquivo',({document:'Novo documento',sheet:'Nova planilha',slides:'Nova apresentação'}[type]));if(!name?.trim())return;
      const ext={document:'.doctxt',sheet:'.csv',slides:'.doosslides'}[type];
      const f={id:uid(),name:name.trim()+ext,type:'file',parent:'root',mime:'application/x-doos-'+type,officeType:type,content:type==='sheet'?'':type==='slides'?JSON.stringify([{title:'Slide 1',body:'Clique para editar este conteúdo.'}]):'<h1>'+escapeHTML(name.trim())+'</h1><p>Comece a escrever...</p>',updated:Date.now()};
      await put('files',f);notify('Arquivo criado e salvo no Doos.');drawRecent();
      if(type==='document')openApp('office-doc',{newInstance:true,fileId:f.id});
      if(type==='sheet')openApp('spreadsheet',{newInstance:true,fileId:f.id});
      if(type==='slides')openApp('office-slides',{newInstance:true,fileId:f.id});
    }
    async function drawRecent(){const files=(await all('files')).filter(f=>f.officeType||/\\.(doctxt|doosslides)$/i.test(f.name)||f.mime==='text/csv').sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,8);const box=root.querySelector('#office-recent');box.innerHTML=files.length?files.map(f=>'<button class="office-recent-item" data-file="'+f.id+'">📄 '+escapeHTML(f.name)+'</button>').join(''):'<p class="muted">Nenhum arquivo criado ainda.</p>';box.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>{const f=files.find(x=>x.id===b.dataset.file);if(f.officeType==='document'||/\\.doctxt$/i.test(f.name))openApp('office-doc',{newInstance:true,fileId:f.id});else if(f.officeType==='slides'||/\\.doosslides$/i.test(f.name))openApp('office-slides',{newInstance:true,fileId:f.id});else openApp('spreadsheet',{newInstance:true,fileId:f.id});});}
    drawRecent();
  }
  async function officeDocument(root,fileId){
    let file=(await all('files')).find(f=>f.id===fileId);if(!file)return notify('Documento não encontrado.');
    root.innerHTML='<div class="toolbar"><input id="office-doc-name" value="'+escapeHTML(file.name)+'"><button data-cmd="bold"><b>B</b></button><button data-cmd="italic"><i>I</i></button><button data-cmd="underline"><u>U</u></button><select id="office-doc-size"><option value="3">Normal</option><option value="5">Título</option><option value="2">Pequeno</option></select><button id="office-doc-save">Salvar</button><button id="office-doc-export">Exportar HTML</button><span id="office-doc-status">Salvo no Doos</span></div><article id="office-doc-editor" class="office-document" contenteditable="true" spellcheck="true"></article>';
    const editor=root.querySelector('#office-doc-editor');editor.innerHTML=file.content||'<h1>Novo documento</h1><p>Comece a escrever...</p>';
    root.querySelectorAll('[data-cmd]').forEach(b=>b.onclick=()=>{editor.focus();document.execCommand(b.dataset.cmd,false,null);});
    root.querySelector('#office-doc-size').onchange=e=>{editor.focus();document.execCommand('formatBlock',false,e.target.value==='5'?'H1':e.target.value==='2'?'H3':'P');};
    async function save(){file={...file,name:root.querySelector('#office-doc-name').value.trim()||'Documento.doctxt',content:editor.innerHTML,updated:Date.now()};await put('files',file);root.querySelector('#office-doc-status').textContent='Salvo na nuvem/localmente';}
    root.querySelector('#office-doc-save').onclick=save;let timer;editor.oninput=()=>{root.querySelector('#office-doc-status').textContent='Salvando...';clearTimeout(timer);timer=setTimeout(save,600);};
    root.querySelector('#office-doc-export').onclick=()=>saveDownload((file.name.replace(/\\.[^.]+$/,'')||'documento')+'.html',new Blob(['<!doctype html><meta charset="utf-8">'+editor.innerHTML],{type:'text/html'}));
  }
  async function officeSlides(root,fileId){
    let file=(await all('files')).find(f=>f.id===fileId);if(!file)return notify('Apresentação não encontrada.');
    let slides=[];try{slides=JSON.parse(file.content||'[]');}catch{}if(!slides.length)slides=[{title:'Slide 1',body:'Clique para editar este conteúdo.'}];let index=0;
    root.innerHTML='<div class="toolbar"><input id="slides-name" value="'+escapeHTML(file.name)+'"><button id="slides-add">＋ Slide</button><button id="slides-delete">Excluir slide</button><button id="slides-save">Salvar</button><button id="slides-export">Exportar</button></div><div class="slides-layout"><nav id="slides-list"></nav><section class="slide-canvas"><input id="slide-title" placeholder="Título do slide"><textarea id="slide-body" placeholder="Conteúdo do slide"></textarea></section></div>';
    const title=root.querySelector('#slide-title'),body=root.querySelector('#slide-body'),list=root.querySelector('#slides-list');
    function sync(){slides[index].title=title.value;slides[index].body=body.value;}
    function draw(){list.innerHTML=slides.map((x,i)=>'<button data-slide="'+i+'" class="'+(i===index?'active':'')+'">'+(i+1)+'. '+escapeHTML(x.title||'Sem título')+'</button>').join('');list.querySelectorAll('[data-slide]').forEach(b=>b.onclick=()=>{sync();index=Number(b.dataset.slide);draw();});title.value=slides[index].title||'';body.value=slides[index].body||'';}
    async function save(){sync();file={...file,name:root.querySelector('#slides-name').value.trim()||'Apresentacao.doosslides',content:JSON.stringify(slides),updated:Date.now()};await put('files',file);notify('Apresentação salva.');}
    root.querySelector('#slides-add').onclick=()=>{sync();slides.push({title:'Novo slide',body:''});index=slides.length-1;draw();};
    root.querySelector('#slides-delete').onclick=()=>{if(slides.length===1)return notify('A apresentação precisa ter pelo menos um slide.');slides.splice(index,1);index=Math.max(0,index-1);draw();};
    root.querySelector('#slides-save').onclick=save;title.oninput=body.oninput=()=>{sync();list.querySelector('[data-slide="'+index+'"]').textContent=(index+1)+'. '+(title.value||'Sem título');};
    root.querySelector('#slides-export').onclick=()=>{sync();const html='<!doctype html><meta charset="utf-8><style>body{font:24px Arial;background:#182333;color:white}.slide{min-height:90vh;padding:8vw;page-break-after:always}</style>'+slides.map(x=>'<section class="slide"><h1>'+escapeHTML(x.title)+'</h1><p>'+escapeHTML(x.body).replace(/\\n/g,'<br>')+'</p></section>').join('');saveDownload('apresentacao.html',new Blob([html],{type:'text/html'}));};
    draw();
  }

  async function bibleApp(root,id){
    const safeBibleGet=(key,fallback='')=>{try{return localStorage.getItem(key)??fallback;}catch(error){console.warn('Preferência bíblica indisponível:',key,error);return fallback;}};
    const safeBibleJSON=(key,fallback)=>{try{const raw=safeBibleGet(key,'');return raw?JSON.parse(raw):fallback;}catch(error){console.warn('Dado bíblico salvo inválido:',key,error);return fallback;}};
    const books=[
      ['Gênesis','genesis',50,'AT'],['Êxodo','exodus',40,'AT'],['Levítico','leviticus',27,'AT'],['Números','numbers',36,'AT'],['Deuteronômio','deuteronomy',34,'AT'],['Josué','joshua',24,'AT'],['Juízes','judges',21,'AT'],['Rute','ruth',4,'AT'],['1 Samuel','1-samuel',31,'AT'],['2 Samuel','2-samuel',24,'AT'],['1 Reis','1-kings',22,'AT'],['2 Reis','2-kings',25,'AT'],['1 Crônicas','1-chronicles',29,'AT'],['2 Crônicas','2-chronicles',36,'AT'],['Esdras','ezra',10,'AT'],['Neemias','nehemiah',13,'AT'],['Ester','esther',10,'AT'],['Jó','job',42,'AT'],['Salmos','psalms',150,'AT'],['Provérbios','proverbs',31,'AT'],['Eclesiastes','ecclesiastes',12,'AT'],['Cânticos','song-of-solomon',8,'AT'],['Isaías','isaiah',66,'AT'],['Jeremias','jeremiah',52,'AT'],['Lamentações','lamentations',5,'AT'],['Ezequiel','ezekiel',48,'AT'],['Daniel','daniel',12,'AT'],['Oséias','hosea',14,'AT'],['Joel','joel',3,'AT'],['Amós','amos',9,'AT'],['Obadias','obadiah',1,'AT'],['Jonas','jonah',4,'AT'],['Miquéias','micah',7,'AT'],['Naum','nahum',3,'AT'],['Habacuque','habakkuk',3,'AT'],['Sofonias','zephaniah',3,'AT'],['Ageu','haggai',2,'AT'],['Zacarias','zechariah',14,'AT'],['Malaquias','malachi',4,'AT'],
      ['Mateus','matthew',28,'NT'],['Marcos','mark',16,'NT'],['Lucas','luke',24,'NT'],['João','john',21,'NT'],['Atos','acts',28,'NT'],['Romanos','romans',16,'NT'],['1 Coríntios','1-corinthians',16,'NT'],['2 Coríntios','2-corinthians',13,'NT'],['Gálatas','galatians',6,'NT'],['Efésios','ephesians',6,'NT'],['Filipenses','philippians',4,'NT'],['Colossenses','colossians',4,'NT'],['1 Tessalonicenses','1-thessalonians',5,'NT'],['2 Tessalonicenses','2-thessalonians',3,'NT'],['1 Timóteo','1-timothy',6,'NT'],['2 Timóteo','2-timothy',4,'NT'],['Tito','titus',3,'NT'],['Filemom','philemon',1,'NT'],['Hebreus','hebrews',13,'NT'],['Tiago','james',5,'NT'],['1 Pedro','1-peter',5,'NT'],['2 Pedro','2-peter',3,'NT'],['1 João','1-john',5,'NT'],['2 João','2-john',1,'NT'],['3 João','3-john',1,'NT'],['Judas','jude',1,'NT'],['Apocalipse','revelation',22,'NT']
    ].map(([name,slug,chapters,testament])=>({name,slug,chapters,testament}));
    let versions=[['bpm','Bíblia Portuguesa Mundial'],['alm1911','Almeida 1911'],['almeida-livre','Bíblia Livre (Almeida 1819)'],['nva','Nova Versão de Acesso Livre'],['onbv','Open Nova Bíblia Viva']];
    const savedProgress=safeBibleJSON('doos_bible_progress',null);
    let language=safeBibleGet('doos_bible_language','pt-br'),book=books.find(b=>b.slug===(savedProgress?.slug||'john'))||books.find(b=>b.slug==='john'),chapter=Math.max(1,Math.min(book.chapters,Number(savedProgress?.chapter)||3)),version=safeBibleGet('doos_bible_version_'+safeBibleGet('doos_bible_language','pt-br'),savedProgress?.version||'bpm'),font=Number(safeBibleGet('doos_bible_font','19')),testament=book.testament,loading=false,theme=safeBibleGet('doos_bible_theme','paper'),spacing=safeBibleGet('doos_bible_spacing','comfortable');
    let favorites=safeBibleJSON('doos_bible_favorites',[]);if(!Array.isArray(favorites))favorites=[];
    root.innerHTML=`<div class="bible-app">
      <aside class="bible-sidebar"><div class="bible-brand"><span>📖</span><div><strong>Bíblia Doos</strong><small>Leitura e reflexão</small></div></div>
      <input class="bible-book-search" id="bible-book-search" placeholder="Buscar livro...">
      <div class="bible-testaments"><button data-testament="AT" class="active">Antigo</button><button data-testament="NT">Novo</button><button data-testament="FV">Favoritos</button></div>
      <div class="bible-book-list" id="bible-book-list"></div></aside>
      <section class="bible-reader"><header class="bible-toolbar"><div><span class="bible-kicker">SUA LEITURA</span><h2 id="bible-heading">João 3</h2></div><div class="bible-tools"><select id="bible-language" aria-label="Idioma da Bíblia"><option value="pt-br">Português</option><option value="es">Español</option><option value="en">English</option></select><select id="bible-version" aria-label="Versão bíblica">${versions.map(v=>'<option value="'+v[0]+'">'+v[1]+'</option>').join('')}</select><select id="bible-theme" aria-label="Tema de leitura"><option value="paper">Papel claro</option><option value="sepia">Sépia</option><option value="green">Verde suave</option><option value="blue">Azul suave</option><option value="dark">Escuro</option><option value="night">Noturno</option></select><select id="bible-spacing" aria-label="Espaçamento do texto"><option value="compact">Compacto</option><option value="comfortable">Confortável</option><option value="relaxed">Amplo</option></select><button id="bible-smaller" title="Diminuir texto">A−</button><button id="bible-larger" title="Aumentar texto">A+</button><button id="bible-fullscreen" class="bible-fullscreen-btn" type="button" title="Abrir leitura em tela cheia" aria-label="Abrir leitura em tela cheia">⛶ Tela cheia</button></div></header>
      <div class="bible-chapter-nav"><button id="bible-prev">← Anterior</button><label>Capítulo <select id="bible-chapter"></select></label><button id="bible-next">Próximo →</button></div>
      <div class="bible-verses" id="bible-verses"><div class="bible-loading">Preparando sua leitura…</div></div><footer class="bible-credit" id="bible-credit">Texto bíblico de versão livre. Créditos da tradução exibidos aqui.</footer></section></div>`;
    const list=root.querySelector('#bible-book-list'),verses=root.querySelector('#bible-verses'),heading=root.querySelector('#bible-heading'),chapterSelect=root.querySelector('#bible-chapter');
    function saveFav(){localStorage.setItem('doos_bible_favorites',JSON.stringify(favorites));}
    function saveProgress(){localStorage.setItem('doos_bible_progress',JSON.stringify({slug:book.slug,chapter,version,language,updated:Date.now()}));}
    function applyReadingStyle(){verses.dataset.theme=theme;verses.dataset.spacing=spacing;verses.style.setProperty('--bible-font',font+'px');root.querySelector('#bible-theme').value=theme;root.querySelector('#bible-spacing').value=spacing;}
    async function loadVersions(){
      const select=root.querySelector('#bible-version');
      try{
        const response=await fetch('https://api.midvash.com/v1/versions?language='+encodeURIComponent(language));
        if(!response.ok)throw Error('Catálogo indisponível');
        const payload=await response.json(),catalog=(payload.data||[]).filter(v=>v.slug&&v.name);
        if(!catalog.length)throw Error('Nenhuma versão disponível');
        versions=catalog.map(v=>[v.slug,v.shortName||v.name]);
        const preferred=language==='es'?'rvr1909':language==='en'?'kjv':'bpm';if(!versions.some(v=>v[0]===version))version=versions.some(v=>v[0]===preferred)?preferred:versions[0][0];
        select.innerHTML=versions.map(v=>'<option value="'+escapeHTML(v[0])+'">'+escapeHTML(v[1])+'</option>').join('');
        select.value=version;localStorage.setItem('doos_bible_version_'+language,version);localStorage.setItem('doos_bible_version',version);saveProgress();
      }catch(error){console.warn('Catálogo de versões bíblicas:',error);}
    }
    function drawBooks(){
      const q=root.querySelector('#bible-book-search').value.trim().toLocaleLowerCase('pt-BR');
      const shown=books.filter(b=>(testament==='FV'?favorites.some(f=>f.slug===b.slug):b.testament===testament)&&b.name.toLocaleLowerCase('pt-BR').includes(q));
      list.innerHTML=shown.map(b=>'<button class="bible-book '+(book.slug===b.slug?'selected':'')+'" data-book="'+b.slug+'"><span>'+escapeHTML(b.name)+'</span><small>'+b.chapters+' cap.</small></button>').join('')||'<p class="bible-empty">Nenhum livro encontrado.</p>';
    }
    async function loadChapter(){
      if(loading)return;loading=true;verses.innerHTML='<div class="bible-loading">Carregando capítulo…</div>';heading.textContent=book.name+' '+chapter;
      chapterSelect.innerHTML=Array.from({length:book.chapters},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===chapter?'selected':'')+'>'+(i+1)+'</option>').join('');
      try{
        saveProgress();const res=await fetch('https://api.midvash.com/v1/'+encodeURIComponent(version)+'/'+encodeURIComponent(book.slug)+'/'+chapter);
        const body=await res.json();if(!res.ok)throw Error(body.error?.message||'Não foi possível carregar este capítulo.');
        const data=body.data||{},raw=Array.isArray(data.verses)?data.verses:[];
        let rows=raw.map((v,i)=>typeof v==='string'?{number:i+1,text:v}:{number:v.verse||v.number||i+1,text:v.text||v.content||''}).filter(v=>v.text);
        if(!rows.length&&data.text)rows=data.text.split(/\n+/).map((line,i)=>({number:i+1,text:line.replace(/^\s*\d+[.:]?\s*/, '')})).filter(v=>v.text);
        if(!rows.length)throw Error('A versão não retornou versículos para este capítulo.');
        verses.innerHTML=rows.map(v=>'<p class="bible-verse" data-verse="'+v.number+'"><sup>'+v.number+'</sup><span>'+escapeHTML(v.text)+'</span><button title="Salvar favorito" aria-label="Favoritar versículo" data-fav="'+v.number+'">'+(favorites.some(f=>f.slug===book.slug&&f.chapter===chapter&&f.verse===v.number)?'★':'☆')+'</button></p>').join('');
        verses.style.setProperty('--bible-font',font+'px');
        root.querySelector('#bible-credit').textContent=body.meta?.copyright||'Versão: '+(data.version||version)+' • Consulte os termos da tradução.';
        verses.scrollTop=0;
      }catch(e){verses.innerHTML='<div class="bible-error">'+escapeHTML(e.message)+'<button id="bible-retry">Tentar novamente</button></div>';root.querySelector('#bible-retry').onclick=loadChapter;}
      finally{loading=false;}
    }
    function selectBook(slug){const found=books.find(b=>b.slug===slug);if(!found)return;book=found;chapter=1;testament=found.testament;drawBooks();loadChapter();}
    list.addEventListener('click',e=>{const b=e.target.closest('[data-book]');if(b)selectBook(b.dataset.book);});
    root.querySelector('#bible-book-search').addEventListener('input',drawBooks);
    root.querySelectorAll('[data-testament]').forEach(b=>b.onclick=()=>{testament=b.dataset.testament;root.querySelectorAll('[data-testament]').forEach(x=>x.classList.toggle('active',x===b));drawBooks();if(testament!=='FV'&&book.testament!==testament)selectBook(books.find(x=>x.testament===testament).slug);});
    verses.addEventListener('click',e=>{const b=e.target.closest('[data-fav]');if(!b)return;const item={slug:book.slug,book:book.name,chapter,verse:Number(b.dataset.fav)};const ix=favorites.findIndex(f=>f.slug===item.slug&&f.chapter===item.chapter&&f.verse===item.verse);if(ix>=0)favorites.splice(ix,1);else favorites.push(item);saveFav();b.textContent=ix>=0?'☆':'★';drawBooks();});
    chapterSelect.onchange=()=>{chapter=Number(chapterSelect.value);loadChapter();};
    root.querySelector('#bible-language').value=language;root.querySelector('#bible-version').value=version;
    root.querySelector('#bible-language').onchange=async e=>{language=e.target.value;localStorage.setItem('doos_bible_language',language);version=localStorage.getItem('doos_bible_version_'+language)||(language==='es'?'rvr1909':language==='en'?'kjv':'bpm');await loadVersions();loadChapter();};
    root.querySelector('#bible-version').onchange=e=>{version=e.target.value;localStorage.setItem('doos_bible_version_'+language,version);localStorage.setItem('doos_bible_version',version);saveProgress();loadChapter();};
    root.querySelector('#bible-theme').onchange=e=>{theme=e.target.value;localStorage.setItem('doos_bible_theme',theme);applyReadingStyle();};
    root.querySelector('#bible-spacing').onchange=e=>{spacing=e.target.value;localStorage.setItem('doos_bible_spacing',spacing);applyReadingStyle();};
    const bibleSurface=root.querySelector('.bible-app'),fullscreenButton=root.querySelector('#bible-fullscreen');
    function setBibleFullscreen(active){
      bibleSurface.classList.toggle('is-reading-fullscreen',active);
      fullscreenButton.textContent=active?'⤢ Sair da tela cheia':'⛶ Tela cheia';
      fullscreenButton.title=active?'Sair da tela cheia (Esc)':'Abrir leitura em tela cheia';
      fullscreenButton.setAttribute('aria-label',active?'Sair da tela cheia':'Abrir leitura em tela cheia');
      if(active)verses.scrollTop=0;
    }
    fullscreenButton.onclick=async()=>{
      const active=!bibleSurface.classList.contains('is-reading-fullscreen');
      setBibleFullscreen(active);
      if(active&&document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();}catch(error){console.info('Tela cheia do navegador indisponível; usando modo de leitura expandido.',error);}}
      else if(!active&&document.fullscreenElement){try{await document.exitFullscreen();}catch(error){console.info('Não foi possível sair do modo de tela cheia do navegador.',error);}}
    };
    const onBibleFullscreenChange=()=>{if(!document.fullscreenElement&&bibleSurface.classList.contains('is-reading-fullscreen'))setBibleFullscreen(false);};
    const onBibleEscape=e=>{if(e.key==='Escape'&&bibleSurface.classList.contains('is-reading-fullscreen'))setBibleFullscreen(false);};
    document.addEventListener('fullscreenchange',onBibleFullscreenChange);
    document.addEventListener('keydown',onBibleEscape);
    root.querySelector('#bible-smaller').onclick=()=>{font=Math.max(15,font-1);localStorage.setItem('doos_bible_font',font);verses.style.setProperty('--bible-font',font+'px');};
    root.querySelector('#bible-larger').onclick=()=>{font=Math.min(27,font+1);localStorage.setItem('doos_bible_font',font);verses.style.setProperty('--bible-font',font+'px');};
    root.querySelector('#bible-prev').onclick=()=>{if(chapter>1){chapter--;loadChapter();}else{const i=books.indexOf(book);if(i>0){book=books[i-1];chapter=book.chapters;testament=book.testament;drawBooks();loadChapter();}}};
    root.querySelector('#bible-next').onclick=()=>{if(chapter<book.chapters){chapter++;loadChapter();}else{const i=books.indexOf(book);if(i<books.length-1){book=books[i+1];chapter=1;testament=book.testament;drawBooks();loadChapter();}}};
    drawBooks();root.querySelectorAll('[data-testament]').forEach(x=>x.classList.toggle('active',x.dataset.testament===testament));applyReadingStyle();loadVersions().then(()=>loadChapter());
  }

  function initDesktopWidgets(){
    const host=document.getElementById('desktop-widgets');if(!host||host.dataset.ready)return;host.dataset.ready='1';
    const defaults=[{id:'clock',title:'Relógio',x:0,y:0},{id:'weather',title:'Clima',x:1,y:0},{id:'calendar',title:'Calendário',x:2,y:0}];
    let layout=JSON.parse(localStorage.getItem('doos_widget_layout')||'null')||defaults;
    const weatherCode=code=>({0:'Céu limpo',1:'Predominantemente limpo',2:'Parcialmente nublado',3:'Nublado',45:'Nevoeiro',48:'Nevoeiro com geada',51:'Garoa leve',53:'Garoa',55:'Garoa intensa',61:'Chuva fraca',63:'Chuva',65:'Chuva forte',71:'Neve fraca',73:'Neve',75:'Neve forte',80:'Pancadas fracas',81:'Pancadas',82:'Pancadas fortes',95:'Trovoadas',96:'Trovoadas com granizo',99:'Trovoadas fortes'}[code]||'Condição variável');
    host.innerHTML='<div class="widget-actions"><button id="widget-add">＋ Widgets</button><button id="widget-reset">Restaurar posição</button></div><div class="widget-grid" id="widget-grid"></div>';
    const grid=host.querySelector('#widget-grid');
    function save(){localStorage.setItem('doos_widget_layout',JSON.stringify(layout));}
    async function getCoords(){
      if(window.DoosNative?.isNative?.()&&window.DoosNative.Geolocation){const p=await window.DoosNative.Geolocation.getCurrentPosition({enableHighAccuracy:false,timeout:12000});return {latitude:p.coords.latitude,longitude:p.coords.longitude};}
      return new Promise((resolve,reject)=>{if(!navigator.geolocation)return reject(Error('Localização não disponível neste aparelho.'));navigator.geolocation.getCurrentPosition(p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude}),e=>reject(Error(e.code===1?'Permita o acesso à localização nas configurações do aparelho.':'Não foi possível obter sua localização.')),{enableHighAccuracy:false,timeout:12000,maximumAge:600000});});
    }
    async function showWeather(el,latitude,longitude,label){
      const temp=el.querySelector('#widget-temp'),desc=el.querySelector('#widget-weather-label'),forecast=el.querySelector('#widget-forecast');
      temp.textContent='…';desc.textContent='Consultando previsão…';
      try{
        const url='https://api.open-meteo.com/v1/forecast?latitude='+latitude+'&longitude='+longitude+'&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=auto';
        const v=await fetch(url).then(r=>{if(!r.ok)throw Error('Serviço de previsão indisponível.');return r.json();});
        temp.textContent=Math.round(v.current.temperature_2m)+'°C';
        desc.textContent=label+' • '+weatherCode(v.current.weather_code)+' • Sensação '+Math.round(v.current.apparent_temperature)+'°C';
        forecast.innerHTML=v.daily.time.map((day,i)=>'<div><span>'+new Date(day+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','')+'</span><strong>'+Math.round(v.daily.temperature_2m_max[i])+'° / '+Math.round(v.daily.temperature_2m_min[i])+'°</strong></div>').join('');
        el.querySelector('#widget-weather-details').textContent='Umidade '+Math.round(v.current.relative_humidity_2m)+'% • Vento '+Math.round(v.current.wind_speed_10m)+' km/h';
        localStorage.setItem('doos_weather_coords',JSON.stringify({latitude,longitude,label}));
      }catch(err){desc.textContent=err.message||'Falha ao consultar previsão.';temp.textContent='--°';}
    }
    async function searchCity(el,city){
      if(!city?.trim())return;
      try{const g=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(city.trim())+'&count=1&language=pt&format=json').then(r=>r.json());if(!g.results?.length)throw Error('Cidade não encontrada.');const p=g.results[0];localStorage.setItem('doos_weather_city',city.trim());await showWeather(el,p.latitude,p.longitude,[p.name,p.admin1].filter(Boolean).join(' • '));}
      catch(err){el.querySelector('#widget-weather-label').textContent=err.message||'Falha ao localizar cidade.';}
    }
    function render(){
      grid.innerHTML='';
      layout.forEach((w,index)=>{
        const el=document.createElement('article');el.className='desktop-widget';el.dataset.widget=w.id;el.style.setProperty('--wx',w.x||0);el.style.setProperty('--wy',w.y||0);
        let body='';
        if(w.id==='clock')body='<div class="widget-clock" id="widget-time">--:--</div><div class="widget-date" id="widget-date"></div>';
        if(w.id==='weather')body='<div class="weather-temp" id="widget-temp">--°</div><div id="widget-weather-label">Busque uma cidade ou use sua localização</div><div id="widget-weather-details" class="muted"></div><div id="widget-forecast" class="widget-forecast"></div><form class="weather-form"><input placeholder="Digite uma cidade" aria-label="Cidade"><button>Buscar</button></form><button type="button" class="widget-location" id="widget-location">◎ Usar minha localização</button>';
        if(w.id==='calendar')body='<div class="widget-date" id="widget-month"></div><div class="widget-calendar" id="widget-days"></div>';
        el.innerHTML='<header draggable="true"><strong>'+w.title+'</strong><button data-remove="'+index+'" aria-label="Remover widget">×</button></header><div class="widget-content">'+body+'</div>';grid.append(el);
        el.querySelector('[data-remove]').onclick=()=>{layout.splice(index,1);save();render();};
        const head=el.querySelector('header');head.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',String(index)));el.addEventListener('dragover',e=>e.preventDefault());el.addEventListener('drop',e=>{e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain'));const to=layout.findIndex(x=>x.id===w.id);if(from!==to&&from>=0){const [item]=layout.splice(from,1);layout.splice(to,0,item);layout.forEach((x,i)=>{x.x=i%3;x.y=Math.floor(i/3);});save();render();}});
        if(w.id==='weather'){
          el.querySelector('form').onsubmit=e=>{e.preventDefault();searchCity(el,e.target.querySelector('input').value);};
          el.querySelector('#widget-location').onclick=async()=>{try{const p=await getCoords();await showWeather(el,p.latitude,p.longitude,'Minha localização');}catch(err){notify(err.message);}};
          const saved=JSON.parse(localStorage.getItem('doos_weather_coords')||'null');
          if(saved)showWeather(el,saved.latitude,saved.longitude,saved.label||'Local salvo');
          else{const city=localStorage.getItem('doos_weather_city');if(city)searchCity(el,city);}
        }
      });
      tickWidgets();
    }
    function tickWidgets(){
      const now=new Date(),t=host.querySelector('#widget-time'),d=host.querySelector('#widget-date'),m=host.querySelector('#widget-month'),days=host.querySelector('#widget-days');
      if(t)t.textContent=now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
      if(d)d.textContent=now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
      if(m)m.textContent=now.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
      if(days){const first=new Date(now.getFullYear(),now.getMonth(),1).getDay(),count=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();days.innerHTML=Array.from({length:first},()=>'<i></i>').concat(Array.from({length:count},(_,i)=>'<span class="'+(i+1===now.getDate()?'today':'')+'">'+(i+1)+'</span>')).join('');}
    }
    host.querySelector('#widget-add').onclick=()=>{const id=prompt('Widget: clock (relógio), weather (clima) ou calendar (calendário)');if(!['clock','weather','calendar'].includes(id))return;if(layout.some(x=>x.id===id)){notify('Esse widget já está na área de trabalho.');return;}layout.push({id,title:{clock:'Relógio',weather:'Clima',calendar:'Calendário'}[id],x:layout.length%3,y:Math.floor(layout.length/3)});save();render();};
    host.querySelector('#widget-reset').onclick=()=>{layout=defaults.map(x=>({...x}));save();render();};
    render();clearInterval(initDesktopWidgets.timer);initDesktopWidgets.timer=setInterval(tickWidgets,1000);
  }

  async function backup(){const data={format:'doos-backup',version:2,created:new Date().toISOString(),files:await all('files'),tasks:await all('tasks'),meta:await all('meta')};saveDownload('doos-backup-'+new Date().toISOString().slice(0,10)+'.json',new Blob([JSON.stringify(data)],{type:'application/json'}));}
  async function restoreBackup(e){const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(data.format!=='doos-backup'||!Array.isArray(data.files)||!Array.isArray(data.tasks))throw Error('Formato inválido');if(!confirm('Restaurar este backup? Os arquivos e tarefas atuais serão substituídos.'))return;for(const f of await all('files'))await del('files',f.id);for(const t of await all('tasks'))await del('tasks',t.id);for(const f of data.files)await put('files',f);for(const t of data.tasks)await put('tasks',t);if(Array.isArray(data.meta)){for(const m of await all('meta'))await del('meta',m.key);for(const m of data.meta)await put('meta',m);}notify('Backup restaurado.');}catch(err){notify('Não foi possível restaurar: '+err.message);}e.target.value='';}
  document.addEventListener('DOMContentLoaded',()=>{
    const landing=$('#landing'),bootScreen=$('#boot');
    const enter=()=>{if(landing)landing.hidden=true;if(bootScreen)bootScreen.hidden=false;boot();};
    ['#enter-doos','#enter-doos-top','#enter-doos-bottom'].forEach(sel=>{const button=$(sel);if(button)button.addEventListener('click',enter);});
  });
})();