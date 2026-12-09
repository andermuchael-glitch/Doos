# Doos Linux — arquitetura proposta

## Objetivo

Disponibilizar um desktop Linux real dentro de uma janela do Doos OS, priorizando navegadores de computador. O Doos continua sendo uma aplicação web estática no GitHub Pages; a máquina virtual roda em infraestrutura separada.

## Decisão técnica

**Arquitetura recomendada:** VM Linux x86_64 em servidor dedicado/VPS, virtualizada com QEMU/KVM, com Debian Stable + XFCE, servidor VNC e acesso pelo navegador via noVNC + websockify.

Motivos:
- Oferece kernel Linux 64 bits e ambiente gráfico convencional.
- Permite instalar ferramentas de desenvolvimento e aplicativos Linux.
- Não depende das limitações de emulação x86 de 32 bits no navegador.
- noVNC fornece cliente VNC HTML5 com WebSocket, redimensionamento, teclado, mouse e clipboard.

## Por que não executar a VM diretamente no GitHub Pages?

GitHub Pages hospeda arquivos estáticos. Não executa QEMU/KVM, processos persistentes, servidores VNC nem WebSocket de backend. Vercel Functions também não devem hospedar a VM persistente. O frontend do Doos precisa se conectar a um serviço de VM separado.

## Componentes

1. **Doos OS frontend**
   - Novo aplicativo "Doos Linux" dentro do gerenciador de janelas.
   - Tela de estado: desconectado, iniciando, conectado, parando e erro.
   - Cliente noVNC carregado sob demanda.
   - Botões conectar/desconectar, tela cheia, enviar Ctrl+Alt+Del e redimensionar.
   - Nenhum segredo de servidor ou senha administrativa embutido no JavaScript.

2. **Gateway de sessões**
   - API HTTPS para solicitar, consultar e encerrar sessão.
   - Valida a identidade do usuário no backend (não confiar em IDs enviados pelo browser).
   - Emite token de curta duração e escopo restrito para WebSocket.
   - Faz proxy WebSocket para o noVNC/websockify da VM.
   - Nunca expõe a porta VNC diretamente à Internet.

3. **Host de virtualização**
   - Linux host com QEMU/KVM e firewall.
   - VM Debian Stable x86_64 com XFCE.
   - VNC acessível somente pela rede privada/loopback do host.
   - Disco virtual persistente, snapshots e limites de CPU/RAM/armazenamento.
   - Inicialmente uma VM dedicada para o usuário; multiusuário exige provisionamento e isolamento por sessão.

## Segurança obrigatória

- TLS para API e WebSocket.
- Tokens curtos, revogáveis e vinculados à sessão e ao usuário autenticado.
- VNC sem exposição pública e sem senha compartilhada no frontend.
- Firewall permitindo apenas o gateway.
- Isolamento de cada VM, sem montagem automática de pastas do host.
- Limites de recursos e tempo ocioso; logs sem capturar conteúdo privado da tela.
- Atualizações do host e da VM, snapshots e backup do disco.
- CORS restrito ao domínio oficial do Doos.
- Não executar comandos recebidos diretamente do frontend no host.

## Persistência e integração com o Doos

- O disco virtual Linux é persistido no servidor e separado do IndexedDB e do Supabase.
- O Supabase pode armazenar metadados da sessão e preferências, nunca a imagem completa do disco.
- A integração de arquivos entre Doos e Linux deve ser uma etapa posterior, por upload/download explícito ou serviço de arquivos autenticado.
- Não alterar nem migrar os arquivos atuais do Doos.

## Etapas de implementação

### Fase 1 — infraestrutura de prova de conceito
- Provisionar um host com suporte a KVM.
- Criar uma VM Debian Stable + XFCE.
- Configurar VNC privado, noVNC e websockify.
- Validar acesso por navegador em HTTPS e WebSocket.

### Fase 2 — gateway seguro
- Criar API de sessão e proxy WebSocket autenticado.
- Validar sessão com a autenticação já usada pelo Doos.
- Testar expiração, revogação, isolamento e firewall.

### Fase 3 — integração no Doos
- Adicionar metadados e renderer do aplicativo Doos Linux.
- Carregar o cliente noVNC sob demanda.
- Criar controles de conexão, tela cheia, redimensionamento e desconexão.
- Não modificar os fluxos existentes de login, arquivos, Bíblia, PDF ou sincronização.

### Fase 4 — estabilidade
- Testes de reconexão, encerramento, persistência após reinício e restauração de snapshot.
- Testes de teclado, mouse, clipboard, escala e resolução.
- Testes de uso prolongado e consumo de recursos.

## Critérios para iniciar a integração visual

A integração no frontend começa depois que existir:
- URL HTTPS do gateway;
- endpoint de criação/consulta/encerramento de sessão;
- endpoint WebSocket autenticado compatível com noVNC;
- política definida para autenticação e persistência.

## Custos e decisões ainda pendentes

A VM completa requer um servidor ligado enquanto estiver em uso. O custo depende de CPU, RAM, disco, tráfego e quantidade de usuários simultâneos. Antes de provisionar, confirmar orçamento mensal e se o primeiro ambiente será exclusivo para um único usuário.

## Limitações da primeira versão

- Não é uma VM executada pelo GitHub Pages; o site é apenas o cliente.
- Desempenho gráfico depende da VPS, conexão e codificação VNC.
- A primeira versão não terá aceleração gráfica 3D dedicada.
- Não haverá acesso direto ao hardware do computador local.
- Não compartilhar arquivos locais automaticamente; isso exige integração explícita e segura.


## Plano compatível com orçamento gratuito e uso pessoal

Pesquisa de opções em 9 de dezembro de 2026:

| Opção | Recursos gratuitos publicados | Adequação |
|---|---|---|
| Oracle Cloud Always Free | Até 2 OCPUs ARM e 12 GB RAM equivalentes no A1 Flex, mais armazenamento dentro dos limites Always Free | Pode hospedar um desktop ARM remoto; capacidade regional não é garantida e não se deve presumir KVM aninhado. |
| GitHub Codespaces | Conta pessoal Free: 120 core-hours e 15 GB de armazenamento por mês | Útil para sessões de desenvolvimento, não para desktop permanente. |
| CheerpX/WebVM | Execução client-side de binários Linux x86 32-bit; CheerpX é gratuito para projetos pessoais conforme os termos publicados | Experimento local no navegador; não equivale a um desktop Linux 64-bit convencional. |
| v86 | Emulação local x86; kernels Linux 64-bit não suportados | Não atende ao requisito de desktop Linux moderno. |

Fontes:
- Oracle Always Free: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- GitHub Codespaces billing: https://docs.github.com/pt/billing/concepts/product-billing/github-codespaces
- CheerpX overview/licensing: https://cheerpx.io/docs/overview
- v86 compatibility: https://github.com/copy/v86

### Decisão para a primeira entrega

Com orçamento zero, não provisionar VM de servidor ainda. A opção gratuita mais próxima de um Linux persistente é avaliar uma instância Oracle Always Free com Debian/Ubuntu ARM e XFCE via noVNC. Porém, isso seria o próprio servidor Linux ARM, não uma VM KVM aninhada, e depende de criar conta, verificar elegibilidade, região e disponibilidade. Não prometer custo zero até conferir que todos os recursos escolhidos estão marcados Always Free.

GitHub Codespaces é alternativa para desenvolvimento temporário, não substituto do desktop Linux.

### Estado do frontend

O aplicativo Doos Linux foi adicionado ao menu como central de status e comparação. Não contém terminal falso nem tenta conectar a endpoints inexistentes. O acesso remoto só será habilitado após provisionar infraestrutura e implementar autenticação, proxy WebSocket, TLS e isolamento.
