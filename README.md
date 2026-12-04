# Katomart on ZimaOS Docker

Adaptador experimental e independente para abrir a interface do Katomart 16.8.0 no navegador. O Electron roda em Docker Linux x86-64, sem transmissão de tela. Testado no Docker Desktop do Windows. **A execução no ZimaOS ainda não foi validada.**

## Início rápido

1. Obtenha sua cópia autorizada do [Katomart](https://katomaro.com/store/katomart) e coloque `Katomart-16.8.0-linux-x86_64.AppImage` na raiz do clone. A construção exige a versão e o SHA-256 definidos no Dockerfile.
2. Com Docker e Compose disponíveis, execute na raiz do clone

```sh
docker compose -f katomart-local/compose.yaml up -d --build
docker compose -f katomart-local/compose.yaml logs --tail 15
```

3. Aguarde `KT local ready`. Abra [o pareamento local](http://127.0.0.1:16440/kt-pair) e siga as instruções da página. Mantenha o código privado.

## O que está disponível

- Login pelo aplicativo original, painel, importação de MP4 da pasta montada em leitura, reprodução e progresso.
- Downloaders oferece somente um resumo das tarefas. A Navegação de Extração e o início de downloads continuam restritos ao desktop.
- O curso Estudo de luz contém uma animação sintética de 30 segundos. O pacote do Katomart, os dados do usuário e a biblioteca pessoal ficam fora do Git.

**Uso local apenas.** A sandbox do Chromium está desativada no contêiner. Todos os navegadores pareados compartilham o perfil. Não exponha a porta nem distribua a imagem construída. A licença e as validações do Katomart continuam sob responsabilidade do aplicativo original.

Consulte o [guia de instalação, atualização e limites](katomart-local/README.md).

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
docker stop kt-lab
```

## Contribuições

O Git ignora novos caminhos por padrão. Inclua cada novo arquivo de código em `.gitignore` e revise `git diff --cached` antes do commit. Preserve o MP4 sintético versionado. Não inclua credenciais, dados de sessão, cursos reais nem arquivos extraídos do aplicativo.
