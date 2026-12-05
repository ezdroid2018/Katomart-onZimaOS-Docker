# Katomart local · adaptação experimental 16.10.0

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

Para mídia avulsa, a variável `KT_MEDIA_HOSTS` aceita nomes exatos de servidores HTTPS confiáveis, separados por vírgula. O padrão inclui interactive-examples.mdn.mozilla.net, mdn.github.io, www.w3schools.com, youtube.com, www.youtube.com e youtu.be. São aceitos MP4, WebM, MP3, M4A e OGG públicos sem parâmetros, credenciais ou cabeçalhos adicionais. Para YouTube, use um vídeo individual com apenas o identificador em /watch?v= ou no link curto. O teste automático verifica o formato do link, sem baixar do YouTube. A lista valida o endereço inicial. O motor nativo gerencia redirecionamentos. Use apenas conteúdo que você tenha autorização para baixar.

## Downloaders → Config

O AppImage fornece os quatro binários em /opt/kato/deps. A construção verifica se executam. O Docker acrescenta [Deno](https://github.com/yt-dlp/yt-dlp/wiki/EJS), fixado por versão e digest. O PATH do contêiner permite detecção automática. A tela também oferece os caminhos explícitos abaixo. Clique em Salvar padrão global para enviá-los ao Katomart. O adaptador rejeita outros executáveis.

| Opção | Caminho |
| --- | --- |
| FFmpeg | `/opt/kato/deps/ffmpeg` com ffprobe na mesma pasta |
| yt-dlp | `/opt/kato/deps/yt-dlp` |
| rclone | `/opt/kato/deps/rclone` |
| Runtime JavaScript | `/usr/local/bin/deno` |
| Cookies do YouTube | Vazio por padrão |

O único caminho opcional aceito para o último campo é `/run/secrets/kt_youtube`, quando um arquivo privado já foi disponibilizado ao contêiner pelo operador. O projeto não fornece esse arquivo, não exporta cookies do navegador e não permite enviar o conteúdo pela página. A autenticação por esse meio não foi testada. Mantenha segredos fora do projeto, da imagem e do Git. A presença de rclone não configura uma conta de nuvem.

O adaptador mostra os campos declarados por cada motor, incluindo tokens e cookies quando previstos. Use apenas suas próprias credenciais autorizadas. O aplicativo valida o plano e a autenticação. O teste verificou os campos da Kiwify sem enviar credenciais.

Para exportar metadados da aba com a extensão opcional KT Rede, abra chrome://extensions ou edge://extensions, ative o modo de desenvolvedor, clique em Carregar sem compactação e selecione a pasta kt-rede na raiz. Na página desejada abra F12, selecione KT Rede e recarregue a página. Filtre as requisições e escolha Baixar HAR ou Baixar JSON. O teste da extensão usa dados fictícios. Ela não envia dados ao Docker, não inclui cabeçalhos, cookies, parâmetros ou corpos e não substitui a captura nativa. Revise os caminhos antes de compartilhar.

Na Navegação de Extração, informe um endereço HTTPS e pressione Enter. A prévia é isolada e os sites podem recusá-la. O botão Abrir em outra aba oferece navegação normal. A página não recebe o conteúdo da sessão, nem captura requisições. O login em outra aba não autentica o motor. Para isso é necessário um retorno de autorização suportado pelo provedor e pelo Katomart. Nuvem, IA, backups e seletores de arquivos adicionais ainda não têm compatibilidade completa. Não use como única cópia de dados.

### Requisições no painel original

Em Navegação de Extração, carregue o HAR ou JSON do KT Rede, ou conecte a extensão para receber novos eventos. Para conectar, recarregue o Katomart após instalar a extensão. Na aba do site, abra F12 → KT Rede → Conectar ao painel local. Cole o código no Katomart e clique em Conectar KT Rede. Mantenha as ferramentas abertas e recarregue o site. Use HAR ou JSON no painel para salvar. Desconecte ao terminar. A conexão acompanha a aba inclusive ao mudar de site e ignora o filtro da extensão.

Os dados ficam em memória no navegador. Limite de 5000 registros e 16 MiB por arquivo. A captura profunda e o gerenciamento da sessão de cookies da janela Electron continuam indisponíveis. O teste de transporte usa Chromium com a extensão real e um evento de rede sintético. Execute `node ../kt-rede/transport.test.cjs` com Playwright e Chromium instalados.

## Atualização local

### Método recomendado para cada novo AppImage

Confirme a origem e o hash com o fornecedor. Salve o arquivo Linux x86-64 na raiz com o nome Katomart-VERSAO-linux-x86_64.AppImage. Dentro desta pasta execute `python candidato.py VERSAO SHA256`. Em seguida, com a instalação atual em execução e nenhuma tarefa ativa, execute `python ativar.py TAG` usando a tag exata impressa pelo teste. O segundo comando requer Docker e Python 3.11+. Para testar em outro computador, transfira a imagem aprovada de forma privada com docker save/load.

O ativador reserva a imagem antiga, para o contêiner e duplica o perfil e a chave em volumes novos. Exige espaço para ambas as versões. Atualiza o arquivo privado .env, verifica a página e reinicia o aplicativo para verificar a persistência da criptografia. O código de pareamento muda. Em caso de falha tenta reativar a instalação anterior. Para reversão manual, copie o arquivo .rollback-IDENTIFICADOR.env indicado para .env e execute `docker compose up -d --no-build --force-recreate`. Uma versão bloqueada pelo fornecedor pode continuar sem acesso mesmo após a reversão.

### Chaveiro sem monitor

Na versão 16.10.0 o Electron avisa que os métodos síncronos de safeStorage serão removidos. Ao atualizar o Electron, valide a migração para a API assíncrona com o valor cifrado da versão anterior.

libsecret-1-0 e gnome-keyring ficam na imagem Debian. O daemon de segredos e o Electron compartilham uma sessão D-Bus privada. A senha aleatória do chaveiro fica no volume de chave, separado do perfil. O adaptador exige gnome_libsecret e verifica um valor cifrado persistente antes de aceitar conexões. Salve os dois volumes juntos em backup protegido. Quem administra o Docker pode acessar ambos. A primeira migração pode exigir novo login. Não use down -v. Não é preciso instalar pacotes no host. O Dockerfile e o AppImage deste projeto exigem amd64.

### Notas e alternativa manual

O diagnóstico offline em `probe-auth.cjs` verificou a distribuição 16.8.0. DIO exporta `codeFromRedirect` e reconheceu um código fictício. NetAcad não exporta esse auxiliar. Ambas as classes oferecem `loginWithBrowser`. Não foi identificado no preload um método de conclusão de login externo. O teste do parser não comprova autenticação, validação do retorno nem vínculo com uma conta.

Para uma nova versão Linux, obtenha o AppImage x86-64 autorizado e confirme seu SHA-256 com o fornecedor. Coloque o arquivo na raiz. Com Python 3.11+, Node.js, Playwright, Chrome e Docker disponíveis, execute nesta pasta `python candidato.py VERSAO SHA256` substituindo os dois valores. O teste usa a porta 16441 e um perfil descartável. Ele não substitui a instalação ativa. Falhas de rede nos exemplos públicos também podem interromper o teste.

Para promover uma versão aprovada, registre a tag da imagem e o nome do volume atuais. Interrompa as tarefas, pare o aplicativo e faça backup privado do perfil e dos downloads. No arquivo local .env configure KT_IMAGE com a tag de candidato impressa, KT_PROFILE com um novo nome de volume e KT_VERSION e KT_SHA256 com os valores testados. Execute `docker compose up -d --no-build`. O novo perfil começa vazio. Preserve o volume anterior para reversão. Para voltar, restaure as variáveis anteriores e execute novamente com --no-build. A reversão não desfaz alterações em pastas compartilhadas. Nunca use down -v.

Para aplicar as mudanças, quando puder interromper a sessão, execute `docker compose up -d --build` nesta pasta. O perfil em volume é preservado. O código de pareamento muda e o aplicativo pode pedir login de novo. Reabra /kt-pair. Evite `down -v`, que apaga o perfil.

O contêiner roda como usuário sem privilégios, sem capacidades Linux e com perfil novo. A sandbox de processos do Chromium fica desativada em razão da configuração do Docker. A página local recebe os dados digitados e o adaptador os encaminha ao aplicativo. Não publique a porta em rede aberta, não monte pastas pessoais e não distribua a imagem construída.

## ZimaOS x86-64

Ainda sem deploy. Para um teste futuro, mantenha a estrutura e a porta em loopback. Acesso remoto exige um canal privado autenticado. Com SSH disponível, pare primeiro o teste local para liberar 16440 e abra o túnel no cliente.

```
ssh -N -L 127.0.0.1:16440:127.0.0.1:16440 USUARIO@IP_DO_ZIMAOS
```

Use o mesmo endereço no navegador e obtenha o código no terminal do servidor. O adaptador exige a origem exata do exemplo. Valide a compatibilidade com Docker, permissões, persistência e login antes de usar dados reais.
