# Resolve Rádio

Sistema web corporativo de rádio para redes de lojas: toca músicas em shuffle,
insere propagandas automaticamente, com **login por loja**, **painel
administrativo** e **monitoramento** em tempo real de todas as lojas.

Deploy **autossuficiente**: sobe numa VPS nova do zero com **HTTPS automático**
(Caddy + Let's Encrypt). Não depende de nenhum proxy/stack pré-existente.

> 📄 Documentação do banco de dados: **[`docs/BANCO-DE-DADOS.md`](docs/BANCO-DE-DADOS.md)**
> (tabelas, relações, criação automática, backup/restore). O banco sobe sozinho
> no deploy — não precisa criar tabelas nem instalar PostgreSQL na mão.

## Arquitetura

```
Internet → radio_proxy (Caddy, SSL automático) → radio_front (Nginx)
                                                     ├── /        Player da loja (Vanilla JS)
                                                     ├── /admin   Painel administrativo (React)
                                                     ├── /api  →  radio_api (Node 20 + Express + Prisma)
                                                     └── /audios  Áudios (volume Docker)
                                                                     │
                                                               radio_db (PostgreSQL 15)
```

- **radio_proxy** (Caddy) é o único que publica portas (80/443) e cuida do SSL.
- **radio_db** e **radio_api** ficam numa rede privada, sem exposição externa.

## Estrutura de pastas

```
resolve-radio/
├── docker-compose.yml         # Orquestra proxy + front + api + db
├── .env.example               # Modelo de variáveis (copie para .env)
├── backend/                   # API Node 20 + Express + Prisma (PostgreSQL)
│   ├── src/
│   │   ├── servidor.js        # App Express
│   │   └── rotas/             # auth, programacao, heartbeat, admin
│   ├── prisma/
│   │   ├── schema.prisma      # Modelo de dados
│   │   └── seed.js            # Config global + admin inicial
│   └── Dockerfile
├── painel-admin/              # Painel React (Vite + TypeScript)
│   └── src/pages/             # Login, Dashboard, Músicas, Propagandas, Lojas, Config
├── player-loja/               # Player da loja (Vanilla JS)
│   ├── index.html             # Login da loja + player
│   ├── assets/logo.svg        # Logo Resolve
│   └── js/                    # config, playlist(fallback), schedule, api-loja, remote, player
└── deploy/
    ├── front.Dockerfile       # Build do painel + Nginx servindo tudo
    ├── nginx.conf             # Proxy /api, /audios e SPA
    ├── Caddyfile              # HTTPS automático (Let's Encrypt)
    ├── gerar-env.sh           # Gera .env com segredos aleatórios
    └── subir.sh               # docker compose up -d --build
```

## Deploy numa VPS nova (passo a passo)

### 1. Pré-requisitos
- Uma VPS (Ubuntu/Debian) com acesso `root` ou `sudo`.
- Um domínio (ex.: `radio.suaempresa.com.br`) com registro **DNS tipo A**
  apontando para o **IP da VPS**. (Sem domínio? Veja "Testar sem domínio".)

### 2. Instalar o Docker (se ainda não tiver)
```bash
curl -fsSL https://get.docker.com | sh
```

### 3. Enviar o projeto para a VPS
Envie a pasta `resolve-radio/` para o servidor (via `git clone`, `scp` ou
upload) e entre nela:
```bash
cd /root/resolve-radio
```

### 4. Gerar o .env (segredos automáticos)
```bash
bash deploy/gerar-env.sh radio.suaempresa.com.br voce@suaempresa.com
```
Isso cria o `.env` com senhas/segredos aleatórios. **Guarde as credenciais de
admin exibidas no final.** (Ou copie `.env.example` para `.env` e edite à mão.)

### 5. Subir tudo
```bash
bash deploy/subir.sh
```
O comando faz o build, sobe os containers, cria as tabelas, roda o seed e o
Caddy emite o certificado SSL automaticamente no primeiro acesso.

### Acessos
- **Player da loja**: `https://radio.suaempresa.com.br/`
- **Painel admin**: `https://radio.suaempresa.com.br/admin`

### Testar sem domínio (HTTP puro)
No `.env`, defina `DOMINIO=:80` e suba normalmente. O acesso fica em
`http://IP-DA-VPS/` (sem SSL — só para testes).

## VPS que JÁ tem outros serviços (portas 80/443 ocupadas)

O `docker-compose.yml` padrão inclui um proxy **Caddy** que ocupa as portas
**80 e 443**. Se a VPS já tiver um proxy reverso (Nginx, Traefik, Caddy,
Coolify, CyberPanel, Plesk...) usando essas portas, há duas opções:

**Como saber o que está ocupando as portas:**
```bash
docker ps
sudo ss -tlnp | grep -E ':80|:443'
```

### Opção 1 — Integrar ao proxy que já existe (recomendado nesse caso)
1. Remova (ou não use) o serviço `radio_proxy` do `docker-compose.yml`.
2. No serviço `radio_front`, publique uma porta interna livre, ex.:
   ```yaml
   radio_front:
     ports:
       - "8090:80"   # escolha uma porta livre na VPS
   ```
3. No proxy existente, aponte o subdomínio (ex.: `radio.suaempresa.com.br`)
   para `http://127.0.0.1:8090`. Exemplos:
   - **Nginx**: um `server` com `server_name radio.suaempresa.com.br;` e
     `proxy_pass http://127.0.0.1:8090;` (o SSL fica no Nginx, via certbot).
   - **Traefik**: labels de roteamento por Host apontando para o `radio_front`
     na porta 80 (como em qualquer outro serviço do Traefik).

### Opção 2 — Deixar o Caddy do projeto cuidar do SSL
Só é possível se as portas 80/443 estiverem livres. Nesse caso, use o
`docker-compose.yml` como está.

> Em caso de dúvida, mande a saída dos dois comandos acima para o responsável
> técnico decidir qual opção usar antes de subir.

## Fluxo de uso

1. No **painel** (`/admin`), faça login com o admin criado no seed.
2. Cadastre **grupos** (opcional), **lojas** (gera código + senha), **músicas** e
   **propagandas** (com grade de horários) e ajuste as **configurações**.
3. Em cada **loja**, abra o player, faça login com código + senha e clique em Play.
4. Acompanhe tudo em **Monitoramento** (online/tocando/parado/offline).

O sistema nasce **vazio**: nenhuma música/loja pré-cadastrada. Tudo é feito pelo painel.

## Regras de negócio

- Shuffle de músicas; propaganda a cada X músicas **ou** Y minutos; retoma de onde parou.
- **Grade de horários**: funcionamento do rádio + restrição de faixas por turno/dias.
- **Programação por grupo** de lojas (ou global).
- **Controle remoto**: volume e inserção de propaganda ao vivo pelo painel.
- **Resiliência**: pula áudios com erro; cache offline; heartbeat tolerante a quedas.

## Atualizações

Depois de alterar o código, na VPS:
```bash
git pull        # (ou reenvie os arquivos)
bash deploy/subir.sh
```
O Nginx envia `Cache-Control: no-cache` para o player e o painel, então as lojas
pegam a nova versão automaticamente ao recarregar.

## Desenvolvimento local (opcional)

- **Backend**: `cd backend && npm install`, configure `DATABASE_URL` para um
  Postgres local, rode `npm run prisma:migrate` e `npm run seed`, depois `npm run dev`.
- **Painel**: `cd painel-admin && npm install && npm run dev`.
- **Player**: sirva a pasta `player-loja/` apontando para a API; ou defina
  `CONFIG.remoto.ativo = false` para usar as playlists locais de teste.

## Segurança

- Senhas com bcrypt; JWT separados para loja e admin; HTTPS automático (Caddy).
- Banco e API ficam na rede privada `radio_interna` (não expostos); só o proxy é público.
- Rotacione os segredos no `.env` (nunca versione o `.env`).
```
