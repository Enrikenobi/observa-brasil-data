# Deploy na Vercel

O frontend (TanStack Start) é publicado na Vercel. O build usa o Nitro, que já vem
configurado por `@lovable.dev/vite-tanstack-config`: quando o build roda na Vercel
(variável `VERCEL` presente), o Nitro escolhe sozinho o preset `vercel` e gera
`.vercel/output` (Build Output API v3) com:

- arquivos estáticos em `static/` (assets com cache imutável de 1 ano);
- uma função Node.js 22 (`__server.func`) que faz o SSR de todas as rotas.

Fora da Vercel (e dentro do Lovable) o preset padrão continua sendo `cloudflare-module`,
então nada muda no fluxo atual do Lovable.

## Configuração do projeto na Vercel

| Campo | Valor |
| --- | --- |
| Framework Preset | TanStack Start (detectado automaticamente) ou Other; os comandos vêm do `vercel.json` |
| Root Directory | `./` |
| Install Command | `bun install --frozen-lockfile` (via `vercel.json`) |
| Build Command | `bun run build` (via `vercel.json`) |
| Output Directory | não preencher (o Nitro gera `.vercel/output`) |

## Variáveis de ambiente

As duas variáveis são `VITE_*`, ou seja, entram no bundle **no momento do build** e
ficam visíveis no navegador. Nunca coloque segredos nelas. Depois de alterar uma
variável, é preciso fazer um novo deploy.

| Variável | Production | Preview | Observação |
| --- | --- | --- | --- |
| `VITE_OBSERVA_DATA_SOURCE` | `mock` (por enquanto) | `mock` | Troque para `api` quando a API existir. |
| `VITE_OBSERVA_API_URL` | vazio | vazio | URL base da API (sem `/` no final), obrigatória no modo `api`. |

Enquanto o modo for `mock`, o site mostra a faixa de "dados fictícios".

## Testar o build da Vercel localmente

```bash
VERCEL=1 bun run build
ls .vercel/output   # config.json, functions/, static/
```

`.vercel/` está no `.gitignore`.
