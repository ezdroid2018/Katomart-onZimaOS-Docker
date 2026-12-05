# Katomart on ZimaOS Docker

Adaptador experimental e independente para abrir a interface do Katomart 16.8.0 no navegador. O Electron roda em Docker Linux x86-64, sem transmissão de tela. Testado no Docker Desktop do Windows. **A execução no ZimaOS ainda não foi validada.**

## Início rápido

1. Obtenha sua cópia autorizada do [Katomart](https://katomaro.com/store/katomart) e coloque `Katomart-16.8.0-linux-x86_64.AppImage` na raiz do clone. A construção exige a versão e o SHA-256 definidos no Dockerfile.
2. Com Docker e Compose disponíveis, entre na pasta do adaptador

```sh
cd katomart-local
docker compose up -d --build
docker compose logs --tail 15
```

3. Aguarde `KT local ready`. Abra [o pareamento local](http://127.0.0.1:16440/kt-pair) e siga as instruções da página. Mantenha o código privado.

## O que está disponível

- Login pelo aplicativo original, painel, importação de MP4 da pasta montada em leitura, reprodução e progresso.
- A tela original Downloaders consulta o catálogo e executa downloads de mídia pública em origens permitidas. O teste verifica o SHA-256 de um MP4 baixado pelo motor do aplicativo.
- O adaptador encaminha comandos de estudo, tarefas, agendamentos e login direto de plataformas. Os motores autenticados ainda exigem validação por plataforma. A navegação permite prévia HTTPS e abertura em outra aba. A captura e a autenticação por janela externa continuam sem integração.
- O curso Estudo de luz contém uma animação sintética de 30 segundos. O pacote do Katomart, os dados do usuário e a biblioteca pessoal ficam fora do Git.

**Uso local apenas.** A sandbox do Chromium está desativada no contêiner. Todos os navegadores pareados compartilham o perfil. Não exponha a porta nem distribua a imagem construída. A licença e as validações do Katomart continuam sob responsabilidade do aplicativo original.

Consulte o [guia de instalação, atualização e limites](katomart-local/README.md).

## Cobertura verificada na versão Linux 16.8.0

| Área | Evidência local | Ainda sem validação |
| --- | --- | --- |
| Acesso | Pareamento, visitante e saída no Chrome. O usuário confirmou o login pessoal em uma revisão anterior. | Login pessoal nesta revisão e MFA |
| Downloaders | Consulta de configuração em 182 fontes, salvamento global e MP4 de três origens com SHA-256 conferido | YouTube, cada motor autenticado, agendamentos, histórico, pausa e cancelamento |
| Meus Cursos | Seleção de pasta, importação, reprodução de MP4 e posição gravada após avançar | Áudio, legendas e outros formatos |
| Editor de cursos | Criação de curso, módulo e aula. Alteração do título da aula. | Anexos, conversão e reorganização de arquivos |
| Estudo | Criação de deck, cartão, banco de questões, tarefa, mapa e caderno. Leitura do cartão salvo. | Demais operações, simulados completos e sincronização |
| Navegação de Extração | Prévia e aba isolada com página de teste | Captura e login vinculado à janela externa indisponíveis |
| Demais módulos | Sem teste funcional completo | IA, colaboração, nuvem, backups, servidor de mídia, configurações e operações nativas |

O teste usa um perfil descartável. Não modifica o perfil da porta 16440. Abrir uma rota ou listar uma plataforma não comprova a execução dos seus comandos. Chamadas opcionais sem integração podem retornar HTTP 400.

## Teste isolado

Com Node.js, Playwright e Google Chrome instalados, execute na raiz usando PowerShell. O teste usa um contêiner descartável, sem conta, e monta somente o curso sintético. A porta 16441 e o nome kt-lab precisam estar livres.

```powershell
docker compose -f katomart-local/compose.yaml -p kt-verificacao build
docker run --rm -d --name kt-lab --init --cap-drop ALL --security-opt no-new-privileges --shm-size 512m -e KT_LAB=1 -p 127.0.0.1:16441:8080 --mount "type=bind,source=$PWD/katomart-local/cursos/Estudo de luz,target=/cursos/Estudo de luz,readonly" kt-verificacao-app
docker logs kt-lab
```

Após a mensagem `KT local ready`, execute

```powershell
node katomart-local/teste.cjs
node --test katomart-local/operations.test.cjs
docker stop kt-lab
```

## Contribuições

O Git ignora novos caminhos por padrão. Inclua cada novo arquivo de código em `.gitignore` e revise `git diff --cached` antes do commit. Preserve o MP4 sintético versionado. Não inclua credenciais, dados de sessão, cursos reais nem arquivos extraídos do aplicativo.
