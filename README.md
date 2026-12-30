# notas-alunos-cna

Aplicacao web para gerenciamento de alunos, turmas, atividades e notas da CNA.

## Desenvolvimento

O backend exige SQL Server. Pode ser usado SQL Server Express local ou um container:

```powershell
docker run --name notas-cna-sqlserver -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='change-me' -p 1433:1433 -d mcr.microsoft.com/mssql/server:2022-latest
```

Crie `back/.env` a partir de `back/.env.example` e `front/.env` a partir de `front/.env.example`.

Instale as dependencias com Yarn:

```powershell
yarn --cwd back install --frozen-lockfile
yarn --cwd front install --frozen-lockfile
```

Execute o backend e o frontend em terminais separados:

```powershell
yarn --cwd back dev
yarn --cwd front dev:web
```

O frontend espera a API em `VITE_API_BASEURL`. Em desenvolvimento use, por exemplo, `http://localhost:8080/`.

A API aquece duas conexoes SQL Server na inicializacao. O pool mantem duas conexoes
ja abertas durante a ociosidade, permite ate dez e fecha as excedentes apos cinco
minutos ociosas. `SQL_POOL_IDLE_TIMEOUT_MS` pode sobrescrever esse tempo em
milissegundos (por exemplo, no teste de integracao); nao e obrigatoria.

## Migrations

Com `DATABASE_URL` configurada, crie uma nova migration a partir do schema:

```powershell
Set-Location back
$env:DATABASE_URL='sqlserver://host:1433;database=notas_cna;user=usuario;password=senha;encrypt=true;trustServerCertificate=true'
yarn prisma migrate dev --name descricao_da_migration
```

No servidor, a migration inicial e novas migrations podem ser aplicadas manualmente pela imagem:

```sh
prisma migrate deploy
```

A migration inicial fica em `back/prisma/migrations/20261223223108_initial_sqlserver/migration.sql`.

## Imagens Docker

- `ghcr.io/montebellerz/notas-alunos-cna-api`: API Node 22, executada como usuario nao root e publica na porta 8080.
- `ghcr.io/montebellerz/notas-alunos-cna-web`: frontend servido pelo nginx na porta 80.

As imagens usam somente tags `sha-<commit completo>` e `prd-build-<run_number>-<run_attempt>`.
