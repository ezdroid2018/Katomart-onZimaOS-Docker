# Katomart local · adaptação experimental 16.8.0

O Chrome exibe o HTML e o JavaScript da distribuição Linux. O Electron executa dentro do Docker em uma tela virtual Xvfb. Nenhum pixel, teclado ou mouse é transmitido. Não há VNC, Xpra, Selkies nem porta de depuração. Este projeto é uma adaptação local, sem suporte oficial.

## Windows

Use o Docker Desktop com contêineres Linux. Mantenha esta pasta, zimaos-poc/appimage_offset.py e o AppImage x86_64 ao lado dela, na estrutura original do projeto. No PowerShell, dentro de katomart-local, execute

```
docker compose up -d --build
docker compose logs --tail 15
```

Aguarde a linha `KT local ready`. Abra [Conectar ao Katomart](http://127.0.0.1:16440/kt-pair). Execute em seu próprio terminal

```
docker exec kt-original-local-app-1 cat /tmp/kt-code
```

Cole o resultado no campo Código local. Ele é uma chave privada para este contêiner, muda a cada inicialização e fica na sessão da aba. Não o compartilhe. O login é uma etapa separada na página original. Todos os navegadores pareados compartilham o mesmo perfil. Use apenas em máquina pessoal. Use Sair no aplicativo para encerrar a sessão, fechar a aba não encerra o login. `docker compose down` nesta pasta preserva o volume do perfil.

## Funcionamento e limites

A construção confere o SHA-256 do AppImage e altera apenas o ponto de entrada do pacote em uma cópia. O inicializador carrega o adaptador e o programa original. Os módulos de autenticação, licenciamento e o preload permanecem intactos. O adaptador usa uma lista explícita de operações com validação de argumentos. Não há execução de comandos ou scripts enviados pelo navegador. A opção de lembrar senha não está integrada. Consultas de estudo exigem confirmação de autenticação pelo Katomart.

## Curso local

No painel, escolha Meus Cursos, Disco local, Escolher Pasta. Clique em Estudo de luz na lista Pastas do Docker, confirme a prévia e clique em Importar. Abra Amanhecer. O exemplo é silencioso e dura 30 segundos. A importação conta para os limites do plano. A pasta cursos é montada somente para leitura. Use a estrutura do exemplo, com uma pasta por curso, módulos numerados e um MP4 H.264 por aula. Use letras ASCII, números, espaço, ponto, hífen ou sublinhado no nome do curso. Mantenha os arquivos no lugar após a importação. O navegador não acessa outras pastas do Windows ou do dispositivo cliente.

O seletor usa xdotool somente dentro do contêiner para confirmar a pasta no diálogo GTK original em inglês. Mudanças de idioma ou geometria podem impedir a seleção. O adaptador exige aprovação da aula pelo Katomart e encaminha pedidos de vídeo ao serviço interno na porta 47100. As preferências comuns do player ficam no navegador.

## Downloaders

A página é a da distribuição original. Para testar, abra Mídia extra, aguarde o destino `/home/kato/Downloads`, cole o [MP4 público de exemplo da MDN](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4) e clique em Baixar mídia. O adaptador repassa os eventos de progresso consultando o renderizador periodicamente. Não transmite registros brutos.

Por padrão, o resultado fica no volume persistente do perfil. No PowerShell, copie o exemplo para a pasta Downloads do Windows com

```powershell
docker cp kt-original-local-app-1:/home/kato/Downloads/flower.mp4 "$HOME/Downloads/flower.mp4"
```

Para guardar os downloads diretamente no host, crie uma pasta exclusiva, vazia e gravável pelo UID 1000. Dentro de katomart-local, crie um arquivo privado `compose.override.yaml` com o caminho absoluto escolhido. Execute `docker compose up -d` nessa pasta, sem a opção `-f`. O novo volume oculta arquivos preexistentes na pasta Downloads interna. Copie-os antes da mudança. Exemplo para um servidor Linux

```yaml
services:
  app:
    volumes:
      - type: bind
        source: /DATA/KatomartDownloads
        target: /home/kato/Downloads
        bind:
          create_host_path: false
```

Para mídia avulsa, a variável `KT_MEDIA_HOSTS` aceita nomes exatos de servidores HTTPS confiáveis, separados por vírgula. O padrão autoriza apenas o exemplo MDN. São aceitos MP4, WebM, MP3, M4A e OGG públicos, sem parâmetros, credenciais ou cabeçalhos adicionais. A lista valida o endereço inicial. O motor nativo gerencia redirecionamentos. Use apenas servidores e arquivos em que confia.

Para cursos, o catálogo, a árvore, a fila e os limites do plano vêm do Katomart. O adaptador aceita usuário e senha somente se o motor declarar esses campos. A autenticação, o armazenamento da conta e as políticas da plataforma continuam a cargo do Katomart. Não há importação de sessões. A leitura do catálogo não comprova o acesso aos cursos. Não foram testados login, download de curso privado, pausa ou agendamento com contas reais.

A Navegação de Extração depende de um componente nativo ausente na página comum. Janelas externas, serviços de nuvem, IA, backups e seletores de arquivos adicionais ainda não têm compatibilidade completa. Não use como única cópia de dados.

## Atualização local

Para aplicar as mudanças, quando puder interromper a sessão, execute `docker compose up -d --build` nesta pasta. O perfil em volume é preservado. O código de pareamento muda e o aplicativo pode pedir login de novo. Reabra /kt-pair. Evite `down -v`, que apaga o perfil.

O contêiner roda como usuário sem privilégios, sem capacidades Linux e com perfil novo. A sandbox de processos do Chromium fica desativada em razão da configuração do Docker. A página local recebe os dados digitados e o adaptador os encaminha ao aplicativo. Não publique a porta em rede aberta, não monte pastas pessoais e não distribua a imagem construída.

## ZimaOS x86-64

Ainda sem deploy. Para um teste futuro, mantenha a estrutura e a porta em loopback. Acesso remoto exige um canal privado autenticado. Com SSH disponível, pare primeiro o teste local para liberar 16440 e abra o túnel no cliente.

```
ssh -N -L 127.0.0.1:16440:127.0.0.1:16440 USUARIO@IP_DO_ZIMAOS
```

Use o mesmo endereço no navegador e obtenha o código no terminal do servidor. O adaptador exige a origem exata do exemplo. Valide a compatibilidade com Docker, permissões, persistência e login antes de usar dados reais.
