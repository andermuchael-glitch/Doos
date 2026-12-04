# GrokOS - Sistema Operacional Web Completo

Um sistema operacional web completo desenvolvido em HTML, CSS e JavaScript puro.

**Versão atual: 1.1**

## Como usar

1. Acesse online: [https://andermuchael-glitch.github.io/Doos/](https://andermuchael-glitch.github.io/Doos/)
2. Ou baixe os arquivos e abra o `index.html` localmente

## Funcionalidades

- Tela de boot animada
- Tela de login (nome de usuário é lembrado)
- Desktop com ícones
- Barra de tarefas com menu iniciar e relógio
- Gerenciador de janelas (arrastar, minimizar, maximizar, fechar)
- Aplicativos:
  - Explorador de Arquivos
  - Bloco de Notas (**com salvamento automático**)
  - **Tarefas (Todo List com persistência)**
  - Calculadora
  - Terminal (com comandos)
  - Navegador
  - Paint
  - Configurações (com opção de limpar dados)
  - Jogo Snake

## Banco de Dados / Persistência

Atualmente o GrokOS usa o **localStorage** do navegador como banco de dados local:

- Nome do usuário é salvo e restaurado
- Conteúdo do Bloco de Notas é salvo automaticamente
- Lista de Tarefas é persistida
- Dados ficam apenas no seu navegador (privados e offline)

### Próximos passos possíveis:

- **IndexedDB**: para um sistema de arquivos virtual mais poderoso (suporta arquivos maiores e estruturas complexas)
- **Firebase / Supabase**: para sincronizar dados entre dispositivos e ter um banco de dados real na nuvem
- **OPFS (Origin Private File System)**: API moderna do navegador para arquivos grandes

## Desenvolvido com Grok

Divirta-se explorando o GrokOS!
