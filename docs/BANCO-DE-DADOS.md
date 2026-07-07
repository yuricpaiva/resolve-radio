# Resolve Rádio — Documentação do Banco de Dados

Este documento descreve o banco de dados do Resolve Rádio para quem vai subir o
sistema na VPS. **Resumo importante:** você **não precisa criar tabelas na mão**.
O banco é criado e populado **automaticamente** no primeiro deploy.

---

## 1. Visão geral

- **SGBD:** PostgreSQL 15 (roda no container `radio_db`).
- **ORM:** Prisma (o backend `radio_api` fala com o banco via Prisma).
- **Rede:** o banco fica na rede privada `radio_interna` e **não é exposto** para
  a internet (só a API acessa).
- **Persistência:** os dados ficam no volume Docker `radio_db_data` (sobrevivem a
  `docker compose down` e a novos deploys).

### Criação automática (o que acontece ao subir)
No `docker-compose.yml`, o serviço `radio_api` roda no start:

```
npx prisma db push --skip-generate   # cria/atualiza as tabelas conforme o schema
node prisma/seed.js                  # cria a config global e o admin inicial
node src/servidor.js                 # sobe a API
```

Ou seja: ao rodar `bash deploy/subir.sh`, o banco é criado, as tabelas são
geradas e o usuário admin inicial é inserido — **sem passo manual**.

---

## 2. Conexão

A API monta a string de conexão a partir das variáveis do `.env`:

```
DATABASE_URL = postgresql://${DB_USER}:${DB_PASSWORD}@radio_db:5432/${DB_NAME}?schema=public
```

Variáveis relevantes no `.env`:

| Variável       | Exemplo          | Descrição                          |
|----------------|------------------|------------------------------------|
| `DB_USER`      | `resolve`        | Usuário do PostgreSQL              |
| `DB_PASSWORD`  | (senha forte)    | Senha do PostgreSQL                |
| `DB_NAME`      | `resolve_radio`  | Nome do banco                      |

> `radio_db` é o **nome do host interno** (nome do container). Só funciona de
> dentro da rede Docker; não é acessível de fora.

---

## 3. Tabelas (modelos)

Resumo das tabelas. Tipos entre parênteses; `?` = campo opcional (aceita nulo).

### `GrupoLoja` — grupos de lojas (ex.: por região)
Permite programação diferente por grupo. Faixas/config com `grupoId` **nulo**
valem para **todas** as lojas (global).

| Campo      | Tipo      | Observações                     |
|------------|-----------|---------------------------------|
| `id`       | Int (PK)  | auto-incremento                 |
| `nome`     | String    |                                 |
| `criadoEm` | DateTime  | default: agora                  |

Relações: 1 grupo → N `Loja`, N `Musica`, N `Propaganda`.

### `Loja` — lojas (cada uma faz login e reporta status)
| Campo       | Tipo       | Observações                              |
|-------------|------------|------------------------------------------|
| `id`        | Int (PK)   | auto-incremento                          |
| `codigo`    | String     | **único** (ex.: `LOJA-001`) — login      |
| `nome`      | String     |                                          |
| `senhaHash` | String     | senha da loja (bcrypt)                    |
| `ativa`     | Boolean    | default: `true`                          |
| `criadaEm`  | DateTime   | default: agora                           |
| `grupoId`   | Int?       | FK → `GrupoLoja` (nulo = sem grupo)      |

Relações: pertence a `GrupoLoja` (opcional); tem 1 `StatusLoja`.
Ao apagar o grupo, `grupoId` vira nulo (`SetNull`).

### `UsuarioAdmin` — usuários do painel administrativo
| Campo       | Tipo               | Observações                        |
|-------------|--------------------|------------------------------------|
| `id`        | Int (PK)           | auto-incremento                    |
| `email`     | String             | **único** — login do painel        |
| `senhaHash` | String             | bcrypt                             |
| `nome`      | String             |                                    |
| `papel`     | PapelAdmin         | `ADMIN` ou `OPERADOR` (def. OPERADOR)|
| `ativo`     | Boolean            | default: `true`                    |
| `criadoEm`  | DateTime           | default: agora                     |

### `Musica` — músicas
| Campo      | Tipo      | Observações                          |
|------------|-----------|--------------------------------------|
| `id`       | Int (PK)  | auto-incremento                      |
| `titulo`   | String    |                                      |
| `artista`  | String?   | opcional                             |
| `arquivo`  | String    | nome do arquivo de áudio ou URL      |
| `ativa`    | Boolean   | default: `true`                      |
| `criadaEm` | DateTime  | default: agora                       |
| `grupoId`  | Int?      | FK → `GrupoLoja` (nulo = global)     |

Relações: pertence a `GrupoLoja` (opcional); tem N `Horario`.

### `Propaganda` — propagandas
| Campo      | Tipo      | Observações                          |
|------------|-----------|--------------------------------------|
| `id`       | Int (PK)  | auto-incremento                      |
| `titulo`   | String    |                                      |
| `arquivo`  | String    | nome do arquivo de áudio ou URL      |
| `ativa`    | Boolean   | default: `true`                      |
| `criadaEm` | DateTime  | default: agora                       |
| `grupoId`  | Int?      | FK → `GrupoLoja` (nulo = global)     |

Relações: pertence a `GrupoLoja` (opcional); tem N `Horario`.

### `Horario` — grade de horários por faixa
Restringe uma música/propaganda a janelas (início–fim) e dias da semana.

| Campo          | Tipo        | Observações                                   |
|----------------|-------------|-----------------------------------------------|
| `id`           | Int (PK)    | auto-incremento                               |
| `tipo`         | TipoFaixa   | `MUSICA` ou `PROPAGANDA`                       |
| `inicio`       | String      | `"HH:MM"`                                      |
| `fim`          | String      | `"HH:MM"`                                      |
| `dias`         | Int[]       | 0=domingo .. 6=sábado (vazio = todos os dias) |
| `musicaId`     | Int?        | FK → `Musica` (Cascade ao apagar)             |
| `propagandaId` | Int?        | FK → `Propaganda` (Cascade ao apagar)         |

### `Config` — configuração global (linha única, `id = 1`)
| Campo                   | Tipo     | Default | Observações                          |
|-------------------------|----------|---------|--------------------------------------|
| `id`                    | Int (PK) | `1`     | sempre 1 (linha única)               |
| `musicasPorPropaganda`  | Int      | `4`     | toca 1 prop. a cada N músicas        |
| `minutosPorPropaganda`  | Int      | `15`    | ou a cada N minutos                  |
| `volumeInicial`         | Float    | `0.8`   | 0.0 a 1.0                            |
| `embaralharMusicas`     | Boolean  | `true`  |                                      |
| `embaralharPropagandas` | Boolean  | `false` |                                      |
| `funcionamento`         | Json     | `[]`    | `[{inicio,fim,dias:[..]}]`           |
| `atualizadaEm`          | DateTime | auto    | atualiza sozinho                     |

### `StatusLoja` — status/heartbeat de cada loja (monitoramento)
1 linha por loja (`lojaId` é PK e FK). É aqui que o painel lê o estado ao vivo e
grava os **comandos remotos** (volume/propaganda) aplicados no próximo heartbeat.

| Campo           | Tipo       | Observações                                       |
|-----------------|------------|---------------------------------------------------|
| `lojaId`        | Int (PK/FK)| → `Loja` (Cascade ao apagar a loja)               |
| `ultimaConexao` | DateTime?  | último heartbeat recebido                         |
| `tocando`       | Boolean    | default: `false`                                  |
| `faixaAtual`    | String?    | título tocando agora                              |
| `volume`        | Int?       | volume atual (0 a 100)                            |
| `versaoPlayer`  | String?    | versão do player na loja                          |
| `ip`            | String?    | IP da loja                                        |
| `cmdVolume`     | Int?       | comando: definir volume (0–100); nulo = nenhum    |
| `cmdTocarProp`  | Boolean    | comando: tocar 1 propaganda agora                 |
| `cmdPropId`     | Int?       | id da propaganda específica; nulo = qualquer      |
| `atualizadaEm`  | DateTime   | atualiza sozinho                                  |

---

## 4. Enums

- **`TipoFaixa`**: `MUSICA` | `PROPAGANDA`
- **`PapelAdmin`**: `ADMIN` | `OPERADOR`

---

## 5. Relações (resumo)

```
GrupoLoja 1 ──── N Loja           (grupoId, SetNull)
GrupoLoja 1 ──── N Musica         (grupoId, SetNull)
GrupoLoja 1 ──── N Propaganda     (grupoId, SetNull)
Loja      1 ──── 1 StatusLoja     (lojaId,  Cascade)
Musica    1 ──── N Horario        (musicaId, Cascade)
Propaganda 1 ─── N Horario        (propagandaId, Cascade)
```

- **SetNull**: ao apagar o grupo, os registros ficam sem grupo (viram globais).
- **Cascade**: ao apagar a loja/música/propaganda, os registros filhos são apagados junto.

---

## 6. Dados iniciais (seed)

No primeiro deploy, `prisma/seed.js` garante:

1. **`Config` (id=1)** com os padrões (4 músicas/propaganda, 15 min, volume 0.8,
   embaralhar músicas, janelas de funcionamento seg–dom).
2. **Usuário admin inicial**, a partir do `.env`:
   - `ADMIN_EMAIL` (default `admin@resolve.local`)
   - `ADMIN_SENHA` (default `trocar@123`)
   - `ADMIN_NOME` (default `Administrador`)

> **Importante:** troque a senha do admin após o primeiro acesso ao painel.
> Nenhuma loja, música ou propaganda vem pré-cadastrada — o sistema nasce vazio.

---

## 7. Operações úteis (na VPS)

Acessar o banco pelo `psql`:
```bash
docker compose exec radio_db psql -U "$DB_USER" -d "$DB_NAME"
# dentro do psql:  \dt   (listar tabelas)   |   \q  (sair)
```

Backup (dump) do banco:
```bash
docker compose exec -T radio_db pg_dump -U "$DB_USER" "$DB_NAME" > backup_$(date +%F).sql
```

Restaurar um backup:
```bash
cat backup_2026-01-01.sql | docker compose exec -T radio_db psql -U "$DB_USER" -d "$DB_NAME"
```

Ver as variáveis (se precisar exportar `DB_USER`/`DB_NAME` no shell):
```bash
export $(grep -E '^DB_(USER|NAME)=' .env | xargs)
```

Recriar o banco do zero (⚠️ apaga TODOS os dados):
```bash
docker compose down
docker volume rm resolve-radio_radio_db_data   # confirme o nome com: docker volume ls
docker compose up -d --build
```

---

## 8. FAQ para o deploy

- **Preciso instalar o PostgreSQL na VPS?** Não. Ele sobe como container Docker.
- **Preciso rodar migrações?** Não. O `prisma db push` cria/atualiza as tabelas
  automaticamente no start da API.
- **Onde ficam os dados?** No volume Docker `radio_db_data` (persistente).
- **E os áudios?** No volume `radio_audios` (não ficam no banco; o banco guarda só
  o nome/URL do arquivo no campo `arquivo`).
- **Como mudo a senha do banco depois?** Ajuste `DB_PASSWORD` no `.env` **antes**
  do primeiro deploy. Se mudar depois, é preciso alterar também no PostgreSQL e
  recriar/atualizar o volume — combine isso com o responsável técnico.
