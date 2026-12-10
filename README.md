# Carona UFRJ

App de carona entre alunos da UFRJ. Quem dirige publica caronas de **ida** (bairro → campus) ou **volta** (campus → bairro). Quem precisa de carona escolhe o ponto de embarque e pede uma vaga. O condutor aceita ou recusa, e as duas partes conversam por um chat 1:1.

Só entram emails `@ufrj.br` e `@poli.ufrj.br`. Para oferecer caronas é preciso ter RG, CNH e comprovante de matrícula aprovados por um administrador.

> MVP para Android, testado no **Expo Go**. O backend é **só Supabase** (Postgres + RLS + RPCs, Storage, Realtime, Edge Function e pg_cron). Não há servidor próprio nem Docker.

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Configuração do zero](#configuração-do-zero)
- [Rodando o app](#rodando-o-app)
- [Usuários de teste (seed)](#usuários-de-teste-seed)
- [Scripts](#scripts)
- [Testes](#testes)
- [Regras de negócio](#regras-de-negócio)
- [Segurança e LGPD](#segurança-e-lgpd)
- [Problemas comuns](#problemas-comuns)
- [Fora do MVP / próximos passos](#fora-do-mvp--próximos-passos)

---

## Funcionalidades

A mesma conta funciona como passageiro e condutor. Todo usuário começa como **passageiro**. O papel **condutor** é concedido automaticamente quando os três documentos são aprovados. O papel **admin** só é atribuído direto no banco.

| Área                  | O que faz                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cadastro e login      | Email institucional (validado no app e por trigger no banco). Senha com 8+ caracteres, letras e números. A confirmação de email está **desativada** no MVP (o código ficou comentado).                                          |
| Perfil                | Foto, nome, curso, endereço, telefone e chave Pix opcional. Endereço e telefone ficam numa tabela privada.                                                                                                                      |
| Documentos            | Envio de foto ou PDF do RG, da CNH e do comprovante de matrícula, com status _em análise / aprovado / rejeitado (com motivo)_. A matrícula vale por um semestre.                                                                |
| Veículos              | Placa (única entre os veículos ativos), marca, modelo, cor e consumo (km/l).                                                                                                                                                    |
| Oferecer carona       | Campus, ida/volta, partida, pontos de passagem e chegada com busca de endereço (Google Places). A rota é desenhada no mapa com distância e duração (Google Routes). Também se definem data, horário, vagas e preço informativo. |
| Encontrar carona      | Abas Ida/Volta, filtro por campus, bairro, data e faixa de horário. A lista e as vagas atualizam em tempo real.                                                                                                                 |
| Solicitações          | O passageiro escolhe o ponto de embarque (atalhos do trajeto, toque no mapa ou busca). O condutor aceita (de forma atômica, sem overbooking) ou recusa com motivo. Os dois lados podem cancelar.                                |
| Viagens               | Aba do passageiro com as solicitações ativas e o histórico.                                                                                                                                                                     |
| Chat                  | Conversa 1:1 por solicitação, em tempo real, com ✓ enviada / ✓✓ lida e contador de não lidas na aba.                                                                                                                            |
| Ciclo da carona       | O condutor toca em **Iniciar** (a partir de 1h antes da saída) e depois em **Concluir**. Um job conclui ou cancela caronas esquecidas.                                                                                          |
| Admin (dentro do app) | Fila de documentos (mais antigos primeiro) com visualização do arquivo, aprovar/rejeitar com motivo, e semestre e validade da matrícula. Também há lista de usuários com busca, ficha e suspensão/reativação.                   |

## Arquitetura

```
┌──────────────── App (Expo / React Native) ─────────────────┐
│ Expo Router · TanStack Query · Zod (schemas compartilhados) │
└───────┬───────────────┬──────────────┬─────────────┬───────┘
        │ PostgREST      │ Realtime     │ Storage     │ Edge Function "maps"
        ▼               ▼              ▼             ▼
┌──────────────────────────── Supabase ──────────────────────────────┐
│ Postgres                                                             │
│  · RLS em todas as tabelas + grants por coluna                       │
│  · RPCs security definer com as regras críticas (aceite atômico…)    │
│  · pg_cron: auto_close_stale_rides a cada 30 min                     │
│ Storage: buckets privados documents/ e avatars/ (URLs assinadas)     │
│ Realtime: rides, ride_requests, messages (respeita o RLS)            │
│ Edge Function maps → Google Places (New), Geocoding e Routes API     │
└──────────────────────────────────────────────────────────────────────┘
```

Princípios:

- **O banco é a fonte da verdade.** O cliente não faz `UPDATE` direto nas tabelas de estado (caronas, solicitações, documentos). Toda transição passa por uma RPC que valida quem chama, o status atual e as vagas. As mensagens de erro de negócio vêm em português (errcode `P0001`).
- **O app só esconde, o banco é quem bloqueia.** As telas de admin aparecem só para quem tem o papel, mas quem barra de fato é `_require_admin()` no Postgres.
- **A chave do Google nunca vai para o app.** Ela fica nos secrets do Supabase e só a Edge Function `maps` a usa. A função exige um usuário logado. O mapa do Expo Go usa a chave embutida no próprio Expo Go.
- **Tipos ponta a ponta.** `pnpm db:types` gera `packages/shared/src/database.types.ts`, e os schemas Zod de formulário ficam em `packages/shared`.

## Estrutura do repositório

```
apps/mobile/                 App Expo (SDK 58)
  src/app/                   Rotas (Expo Router)
    (auth)/                  entrar, cadastrar
    (app)/(tabs)/            Caronas · Viagens · Mensagens · Oferecer · Perfil
    (app)/rides/             publicar, detalhe, solicitar vaga
    (app)/chat/[requestId]   conversa
    (app)/admin/             documentos e usuários (só admin)
  src/features/<feature>/    api.ts (hooks TanStack Query), components/, format.ts
    auth, profile, documents, vehicles, campuses, maps, rides, requests, chat, admin
  src/components/ui/         componentes visuais (Button, Card, Badge, ReasonDialog…)
  src/lib/                   cliente Supabase, query keys, erros, storage, pickers
  src/theme/tokens.ts        cores e espaçamentos do mockup
packages/shared/             tipos gerados do banco, schemas Zod, constantes, dinheiro, polyline
supabase/
  migrations/                schema → RLS → RPCs → ajustes por etapa
  tests/                     pgTAP (*.test.sql) + teste de concorrência (*.concurrency.mjs)
  functions/maps/            Edge Function (Deno) para o Google Maps Platform
  seed.sql                   dados de exemplo (idempotente)
  config.toml
scripts/                     runner dos testes SQL, seed, wrapper do CLI, smoke tests
```

## Configuração do zero

### Pré-requisitos

- Node 20+ e **pnpm** (`npm i -g pnpm`)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`supabase login` uma vez)
- Um projeto no [Supabase](https://supabase.com) (o free tier serve)
- Uma chave do Google Cloud com **Places API (New)**, **Routes API** e **Geocoding API** ativadas
- Celular Android com **Expo Go** (ou um emulador do Android Studio)

### Passo a passo

1. **Dependências**

   ```bash
   pnpm install
   ```

2. **Variáveis de ambiente**: copie os exemplos e preencha:

   ```bash
   cp .env.example .env                        # scripts: SUPABASE_DB_URL, SUPABASE_PROJECT_REF
   cp apps/mobile/.env.example apps/mobile/.env  # app: URL do projeto + publishable key
   ```

   - `SUPABASE_DB_URL`: Dashboard → **Connect** → _Session pooler_. Senhas com caracteres especiais (`#`, `@`…) funcionam, porque o script as codifica.
   - `EXPO_PUBLIC_SUPABASE_URL` é `https://<project-ref>.supabase.co`, e **não** a URL do dashboard.
   - A `service_role` key **nunca** é usada, nem no app nem nos scripts.

3. **Banco** (migrations + dados de exemplo + tipos):

   ```bash
   pnpm db:push    # aplica supabase/migrations
   pnpm db:seed    # usuários, campi, carros, caronas e arquivos de exemplo
   pnpm db:types   # opcional: regenera os tipos (já versionados)
   ```

4. **Auth** (Dashboard → Authentication → Sign In / Providers → Email): desative **Confirm email**, como em `supabase/config.toml`. Para reativar a confirmação no futuro, veja os comentários "CONFIRMAÇÃO DE EMAIL DESATIVADA" no código.

5. **Google Maps** (a chave fica só no Supabase):

   ```bash
   supabase secrets set GOOGLE_MAPS_API_KEY=<sua-chave> --project-ref <project-ref>
   supabase functions deploy maps --project-ref <project-ref> --use-api
   pnpm maps:smoke   # confere autocomplete, detalhes, geocoding reverso e rota
   ```

   Restrinja a chave no Google Cloud às três APIs acima.

6. **Conferência**

   ```bash
   pnpm lint && pnpm typecheck && pnpm test   # app + shared
   pnpm db:test                               # testes SQL no projeto remoto
   pnpm db:test:storage                       # policies do Storage pela API real
   ```

> ⚠️ Os scripts `db:*` rodam contra o projeto do `.env`. Use-os só em projetos de **desenvolvimento**: o seed reseta as caronas de exemplo.

## Rodando o app

```bash
pnpm dev          # sobe o Metro (expo start) — leia o QR code com o Expo Go
```

O celular e o computador precisam estar na mesma rede. Se não estiverem, use `pnpm --filter @carona/mobile exec expo start --tunnel`.

Para testar o tempo real, use dois aparelhos (ou aparelho + emulador) logados com usuários diferentes.

## Usuários de teste (seed)

Senha de todos: **`Carona123`**

| Email                    | Perfil                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| `dev.admin@ufrj.br`      | Administradora                                                                           |
| `dev.lucas@poli.ufrj.br` | Condutor aprovado (caronas de amanhã 7h20 e 18h10, e uma que sai **40 min após o seed**) |
| `dev.marina@ufrj.br`     | Condutora aprovada (amanhã 7h35)                                                         |
| `dev.rafael@ufrj.br`     | Condutor aprovado (amanhã 8h00)                                                          |
| `dev.bruno@ufrj.br`      | RG, CNH e matrícula **na fila do admin**                                                 |
| `dev.julia@ufrj.br`      | Passageira (RG aprovado): aceita nas caronas de Lucas e Marina                           |
| `dev.joao@poli.ufrj.br`  | Passageiro (RG aprovado): pendente com Lucas, aceito com Rafael e na carona de "agora"   |

O seed é idempotente: rodar `pnpm db:seed` de novo volta as caronas, as solicitações e a fila do admin ao estado inicial. Ele também envia imagens de exemplo para os documentos.

### Roteiro de teste completo

1. **Admin**: entre como `dev.admin`, vá em Perfil → Validar documentos e abra o RG do Bruno. Aprove o RG e a CNH. Na matrícula, informe o semestre e a validade e aprove. O Bruno vira condutor.
2. **Publicar**: como `dev.bruno`, cadastre um veículo e publique uma carona com pontos de passagem.
3. **Solicitar**: como `dev.julia`, encontre a carona, escolha o ponto de embarque e solicite.
4. **Aceitar/recusar**: o Bruno vê a solicitação chegar na hora e aceita. As vagas caem nas duas telas.
5. **Chat**: os dois conversam. O selo de não lidas aparece na aba Mensagens e o ✓✓ fica azul quando o outro lê.
6. **Ciclo**: rode `pnpm db:seed` e, como `dev.lucas`, abra a carona que sai em 40 min. Toque em **Iniciar** e depois em **Concluir**. O João vê "Carona em andamento" e depois "Viagem concluída".
7. **Moderação**: como admin, suspenda a Júlia em Usuários. As solicitações dela são canceladas e as vagas voltam.

## Scripts

| Comando                | O que faz                                                                |
| ---------------------- | ------------------------------------------------------------------------ |
| `pnpm dev`             | Expo (Metro) do app                                                      |
| `pnpm lint`            | ESLint (inclui as regras do React Compiler / react-hooks)                |
| `pnpm typecheck`       | `tsc --noEmit` em todos os pacotes                                       |
| `pnpm test`            | Vitest (schemas Zod e utilitários do `@carona/shared`)                   |
| `pnpm format`          | Prettier                                                                 |
| `pnpm db:push`         | Aplica as migrations no projeto do `.env`                                |
| `pnpm db:seed`         | Aplica `supabase/seed.sql` e envia os arquivos de exemplo dos documentos |
| `pnpm db:types`        | Gera os tipos TypeScript do banco em `packages/shared`                   |
| `pnpm db:test`         | Roda `supabase/tests` (pgTAP + concorrência) no projeto remoto           |
| `pnpm db:test:storage` | Testa as policies do Storage com usuários reais do seed                  |
| `pnpm maps:smoke`      | Testa a Edge Function `maps` (Google) com um usuário do seed             |

## Testes

Os testes SQL usam **pgTAP** e rodam no projeto remoto **sem Docker**. O `scripts/db-test.mjs` envolve cada arquivo em `BEGIN … ROLLBACK` e injeta helpers (`tests.create_user`, `tests.authenticate_as`, …) que simulam usuários com `role authenticated` + claims de JWT, como o PostgREST faz. Nada fica gravado.

| Arquivo                      | Cobre                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `010_rls`                    | Isolamento entre usuários: dados privados, documentos, veículos, chat; admin não lê chat |
| `020_rpcs`                   | Publicar, solicitar, aceitar, recusar, cancelar (vaga devolvida), suspensão              |
| `030_accept.concurrency.mjs` | Dois aceites simultâneos para a última vaga em conexões separadas: **só um vence**       |
| `040_documents`              | Envio na própria pasta, bloqueio de documento pendente duplicado, reenvio após rejeição  |
| `050_requests`               | Exigência de RG, caixa de entrada do condutor                                            |
| `060_chat`                   | Lista de conversas, não lidas, marcar como lida, somente leitura após encerrar           |
| `070_admin`                  | Fila de documentos, semestre/validade, papel de condutor, autorrevisão bloqueada         |

## Regras de negócio

**Carona** (`ride_status`)

```
aberta ⇄ lotada ──Iniciar──▶ em_andamento ──Concluir──▶ concluida
   │        │
   └────────┴──Cancelar──▶ cancelada
```

- Publicar exige RG, CNH e matrícula aprovados, a matrícula dentro da validade (data de Brasília) e o usuário não suspenso.
- **Iniciar** só é possível a partir de 1h antes da saída. As solicitações pendentes são recusadas ("A carona já saiu").
- **Concluir** marca os passageiros aceitos como `concluida`, o que alimenta o histórico.
- **Job `auto-close-stale-rides`** (pg_cron, a cada 30 min): 6h após a saída, uma carona esquecida com passageiros é concluída e uma sem passageiros é cancelada.
- Cancelar a carona cancela em cascata as solicitações ativas, com o motivo.

**Solicitação** (`request_status`): `pendente → aceita | recusada | cancelada`, e `aceita → concluida | cancelada`.

- Só uma solicitação ativa por passageiro por carona (índice único parcial).
- Para solicitar é preciso ter um RG enviado (em análise ou aprovado).
- O aceite usa `SELECT … FOR UPDATE` na carona: sem overbooking. A carona passa a `lotada` quando as vagas chegam a 0.
- Cancelar uma solicitação aceita devolve a vaga e reabre a carona. Depois que a carona sai, não é possível cancelar.
- O preço é copiado para a solicitação no momento do pedido, e é só informativo (Pix opcional no perfil).

**Chat**: existe uma conversa por solicitação. Dá para escrever enquanto ela está `pendente` ou `aceita`. Depois disso, a conversa vira somente leitura.

**Admin**: a rejeição exige motivo. A matrícula exige semestre (`2026.2`) e validade. Um admin não revisa o próprio documento. A suspensão exige motivo e cancela as caronas e solicitações futuras do usuário, devolvendo as vagas. Um usuário suspenso não publica, não solicita, não envia documentos e não escreve no chat.

## Segurança e LGPD

- **RLS em todas as tabelas**, com `revoke all` seguido de grants **por coluna**. O cliente só insere ou edita as colunas permitidas.
- Endereço e telefone ficam em `profile_private`, que só o dono e os admins leem. O RLS filtra linhas, não colunas, por isso a tabela separada.
- Os documentos ficam no bucket privado `documents/{uid}/…`. Só o dono e os admins acessam, por **URL assinada de 60 s**. Ninguém sobrescreve nem apaga arquivos, o que preserva o histórico.
- O condutor vê apenas o **selo** do RG do passageiro (verificado / em análise), nunca o documento.
- O admin **não lê** o chat privado.
- As RPCs são `security definer` com `search_path = ''`, e os helpers internos não têm `execute` para `authenticated`.
- O Realtime respeita o RLS: um usuário só recebe eventos das próprias conversas e solicitações.

## Problemas comuns

| Sintoma                                        | Solução                                                                                                                 |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `npx expo install` falha com `EPERM`           | Feche o Metro (`pnpm dev`) antes: ele trava arquivos em `node_modules` no Windows.                                      |
| App não conecta ("Sem conexão com o servidor") | Confira `EXPO_PUBLIC_SUPABASE_URL` (`https://<ref>.supabase.co`) e reinicie o Metro com `-c` após editar o `.env`.      |
| Busca de endereço não retorna nada             | Rode `pnpm maps:smoke`. Se der erro de chave, refaça o `supabase secrets set` e confira as APIs ativas no Google Cloud. |
| Carona do seed não aparece                     | As caronas são de **amanhã**. Rode `pnpm db:seed` de novo (ele recalcula as datas).                                     |
| Não dá para iniciar a carona                   | Só a partir de 1h antes da saída. Use a carona do Lucas que sai 40 min após o seed.                                     |
| Email "não confirmado" no login                | Desative _Confirm email_ no dashboard (passo 4).                                                                        |

## Fora do MVP / próximos passos

- **Push notifications** (a tabela `push_tokens` já existe). Exigem um dev build/EAS, porque o Expo Go não serve.
- **Estatísticas**: histórico de viagens, economia de combustível e comparação ônibus × carona. O modelo já guarda `distance_km`, `km_per_liter`, `price_cents` copiado na solicitação, os status concluídos e `app_settings` (preço do combustível e tarifa de ônibus).
- Avaliações entre usuários, denúncias e paginação do chat.
- Projeto Supabase separado para produção, SMTP próprio e reativação da confirmação de email.
