# Doos OS 2.0 — Lightweight Web Desktop

Doos OS is a browser-based desktop environment built with vanilla HTML, CSS and JavaScript. It is not a native operating system and does not execute Windows applications.

## Run
- Recommended: publish with GitHub Pages or serve this directory over HTTP/HTTPS.
- Open \`index.html\`. For PWA/offline support, use HTTPS (GitHub Pages works) or localhost.
- Opening the file directly (\`file://\`) works for the basic UI, but service workers/PWA require a secure origin.

## Included in 2.0
- Lightweight desktop, start menu, taskbar and draggable/minimize/maximize windows.
- IndexedDB storage for files and tasks.
- File manager: create folders/text files, import files (5 MB limit), rename/delete via right-click, download and export backup.
- Text editor with automatic save and TXT export.
- Task list with persistence.
- Calculator with input validation (no eval).
- Internal terminal commands: help, date, whoami, clear, ls, mkdir, touch, cat.
- Light/dark theme, backup/restore and local settings.
- Service worker caching for offline shell.

## Storage and privacy
Files and tasks remain in the current browser profile on the current device. Clearing browser site data may erase them. Export backups regularly. The login screen is a local profile selector, not secure authentication. No cloud sync is included.

## Hardware targets
The app avoids frameworks, external fonts and third-party runtime dependencies; apps load on demand and animations respect reduced-motion preferences. Actual performance depends on the browser and device. IndexedDB quota and file APIs vary by browser.

## Roadmap
Native OS integration, richer document formats, spreadsheet editor, PDF viewer, file-system access permission flow, robust file conflict handling, automated tests and signed releases are future work.

## Additional apps in 2.1
- Process manager for Doos app windows (not OS processes).
- Session download history for downloads initiated by the Doos apps.
- Basic CSV spreadsheet editor with cell editing, import and export.
- Local PDF viewer using the browser's built-in PDF support.
- ZIP creator (uncompressed ZIP entries) for files stored in the Doos file manager.
- Browser diagnostics using exposed Web APIs only.
- App center listing the included apps.

## Known limitations
- The process manager cannot inspect or terminate other browser tabs or operating-system processes.
- Download history is session-only; the browser owns the actual downloads folder.
- Spreadsheet support is intentionally CSV-only, not XLSX formulas/macros.
- PDF rendering depends on the browser's built-in PDF viewer.
- ZIP files use the ZIP "stored" method (no compression); extraction is not yet included.
- Hardware diagnostics report only information the browser exposes; no temperature, disk health, GPU benchmark or physical sensor tests.
- Binary file blobs are not fully serialized by the current JSON backup format. Export those files separately before moving devices.


## Doos OS 2.2

- **Calendário:** visualização mensal e cadastro de compromissos com data e horário, armazenados localmente no navegador.
- **Contatos:** cadastro, busca, edição e exclusão de contatos, com atalho para abrir conversa no WhatsApp.
- **Privacidade:** calendário e contatos ficam no IndexedDB do navegador; não são enviados para servidores.


## Doos OS 3.0 — interface futurista e novos aplicativos

- **Cofre seguro:** gerenciador local de credenciais. Usa PBKDF2 (310.000 iterações) para derivar uma chave AES-256-GCM. A senha mestra não é armazenada; se for esquecida, o conteúdo não pode ser recuperado.
- **Galeria:** visualiza imagens importadas no Explorador ou diretamente pela galeria.
- **Música:** reproduz arquivos de áudio selecionados no dispositivo, com fila e controles básicos.
- **Central de notificações:** histórico local de alertas, com marcação de leitura e limpeza.
- **Interface:** tema futurista com superfícies translúcidas, detalhes neon ciano/violeta, grade de fundo e janelas com efeito de vidro.

**Privacidade:** os aplicativos não enviam arquivos, fotos, músicas, contatos ou credenciais para servidores. O cofre armazena somente conteúdo criptografado no IndexedDB. O backup JSON pode conter o cofre criptografado e outros dados locais; mantenha esse arquivo protegido.


## Doos AI — assistente híbrido

O Doos AI combina um agente local no navegador com respostas de IA online por uma API serverless protegida.

- **Modo local:** abre aplicativos, consulta tarefas, localiza arquivos e calcula expressões simples. Funciona sem internet.
- **Modo online:** encaminha a conversa para o Vercel AI Gateway a partir de uma função serverless; a chave/token de acesso ao provedor não fica no navegador.
- **Fallback:** se a rede ou o serviço online falhar, o assistente tenta responder usando os recursos locais.
- **Privacidade:** o histórico da conversa é armazenado no IndexedDB deste navegador. O contexto enviado ao serviço online é limitado à conversa recente e à lista de aplicativos; arquivos, contatos, senhas e documentos não são enviados automaticamente.
- **Voz:** usa a API de reconhecimento de fala do navegador quando disponível.
- **Limites atuais:** o agente local executa apenas ações explícitas e limitadas dentro do Doos. Não controla o sistema operacional, não executa comandos arbitrários e não altera/exclui arquivos por conta própria.

### Backend

O backend fica no projeto Vercel `doos-ai-api`, no arquivo `api/chat.js`. O projeto usa OIDC do Vercel para autenticar no AI Gateway, sem colocar segredos no código do navegador. A API aceita apenas chamadas do domínio GitHub Pages do Doos.

Endpoint de produção: `https://doos-ai-api.vercel.app/api/chat`.

---

## Melhorias em andamento (branch improve/opfs-and-modular-storage)

- **Armazenamento OPFS**: nova camada em `src/core/storage.js` que prefere o Origin Private File System para melhor desempenho com arquivos binários e maior capacidade. Fallback automático para IndexedDB.
- **Window Manager modular**: esqueleto em `src/core/window-manager.js` para facilitar a evolução da gestão de janelas.
- **Build atualizado**: o `storage.bundle.js` é gerado e expõe `window.DoosStorage`.

Essas mudanças são aditivas e não quebram o comportamento atual. Veja `src/core/README.md` para o plano de adoção.
