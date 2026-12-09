# Integração de dados

O app ainda consome dados fictícios via `src/lib/observa-data.ts`, que isola
`src/data/mock.ts` das telas. Quando a API real estiver disponível, mantenha as
telas importando da camada de domínio e troque a implementação por consultas
validadas.

## Contrato esperado

`contracts.ts` define os schemas Zod para os principais payloads:

- municípios
- alertas
- contratos
- séries de receita/despesa
- composições por categoria
- FPM
- indicadores socioeconômicos
- relatórios
- fontes de dados
- receitas municipais por origem
- despesas municipais por função
- contratos municipais enriquecidos
- indicadores municipais por categoria
- séries históricas municipais

`adapters.ts` valida payloads brutos e transforma o snapshot da API em blocos
canonicos por dominio (`municipios`, `receitasMunicipais`,
`despesasMunicipais`, `contratosMunicipais`, `indicadoresMunicipais`,
`seriesHistoricasMunicipais`, etc.). Campos opcionais da API viram arrays
vazios para simplificar os hooks.

O endpoint agregado inicial esperado pelo client é:

```txt
GET /snapshot
```

## Validação local

Para testar o caminho `api` sem depender da API real, suba o fixture HTTP:

```powershell
bun run mock:api
```

Em outro terminal, rode a aplicação apontando para o mock:

```powershell
$env:VITE_OBSERVA_DATA_SOURCE="api"
$env:VITE_OBSERVA_API_URL="http://127.0.0.1:4174"
bun run dev
```

O servidor fake expõe:

- `GET /health`
- `GET /snapshot`

O payload servido fica em `docs/api-snapshot.fixture.json` e deve acompanhar a
evolução de `contracts.ts`.

Configure a URL pública da API com:

```txt
VITE_OBSERVA_DATA_SOURCE=api
VITE_OBSERVA_API_URL=https://api.exemplo.gov.br
```

`VITE_OBSERVA_DATA_SOURCE` aceita `mock` ou `api`. O valor padrao e `mock`.
Quando `api` estiver selecionado, a UI passa a sinalizar a intencao de uso da
API, mas ainda usa fallback local ate os hooks serem migrados para consultas
assincronas.

## Migração sugerida

1. Implementar o endpoint `/snapshot` ou endpoints equivalentes por módulo.
2. Validar respostas com `observaSnapshotSchema` antes de alimentar a UI.
3. Migrar `src/lib/observa-data.ts` para usar TanStack Query ou server
   functions, preservando os exports consumidos pelas rotas.
4. Remover `src/data/mock.ts` apenas depois que as telas principais tiverem
   estados de carregamento, erro e vazio validados.

## Camada de leitura no frontend

`src/hooks/use-observa-data.ts` concentra os primeiros hooks de leitura do app.
Eles ainda retornam dados locais, mas ja usam o formato `data`, `isLoading`,
`error`, `source` e `updatedAt` para facilitar a futura troca por TanStack
Query ou `createServerFn` sem reescrever as telas.

`src/lib/data-source.ts` centraliza a selecao `mock|api`, a URL publica da API
e o estado de fallback exibido nas telas.

Cobertura atual: dashboard, lista de municipios, perfil municipal, alertas,
mapa regional, relatorios e contratos. As paginas fiscais ja recebem a lista
base por hook e mantem apenas agregacoes de apresentacao no proprio componente.

## Documentos relacionados

- `docs/data-sync.md` descreve pipeline, fontes, validacao, versionamento e
  regras de qualidade de dados.
- `docs/api-contract.md` descreve endpoints esperados, filtros, metadados e
  padrao de erros.
