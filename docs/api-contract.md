# Contrato de API

Este documento descreve os endpoints esperados para substituir os dados
demonstrativos do frontend por dados reais sincronizados.

## Base URL

Configuracao no frontend:

```txt
VITE_OBSERVA_DATA_SOURCE=api
VITE_OBSERVA_API_URL=https://api.observabrasil.local
```

Use `VITE_OBSERVA_DATA_SOURCE=mock` para manter a aplicacao em dados locais.
Se a API falhar, o frontend volta para o mock e mostra a faixa de dados fictícios.

### Snapshot estático do ETL

Enquanto não existe API, o ETL em `etl/` gera `public/data/snapshot.json` neste
mesmo contrato, e o site usa `VITE_OBSERVA_API_URL=/data/snapshot.json` (URL
terminada em `.json` é buscada diretamente). Diferenças em relação ao mock:

- `municipios[].id` é o código IBGE de 7 dígitos, repetido em `codigoIbge`;
- `idh` e `eficiencia` vêm `null` (sem fonte oficial integrada ainda) e
  `transparencia` é a pontualidade das entregas ao SICONFI;
- campos extras opcionais: `regiao`, `populacaoAno`, `exercicio`, `pib`
  (R$ milhões), `pibPerCapita` (R$), `pibAno`;
- `seriesHistoricasMunicipais[].score` é omitido;
- `serieReceitaDespesa[].mes` traz o ano (a DCA é anual);
- `alertas`, `contratos`, `contratosMunicipais` e `relatorios` vêm vazios;
- `metadata` traz `geradoEm`, `exercicioFiscal`, `fontes` e `camposSimulados`.

## Padroes Gerais

- Todas as respostas devem usar JSON.
- Datas devem estar em ISO 8601.
- Valores monetarios devem ser numericos, sem formatacao.
- Todo payload deve incluir competencia ou exercicio quando aplicavel.
- Respostas paginadas devem expor `page`, `pageSize`, `total` e `items`.
- Erros devem retornar `code`, `message` e `details`.

## Endpoints Principais

### Snapshot

```txt
GET /snapshot
```

Uso inicial para hidratar dashboards e validar a troca dos mocks.

Inclui:

- municipios;
- alertas;
- contratos;
- receitas municipais;
- despesas municipais;
- indicadores municipais;
- series historicas;
- fontes de dados;
- relatorios.

### Municipios

```txt
GET /municipios
GET /municipios/{municipioId}
GET /municipios/{municipioId}/perfil
```

Filtros:

- `uf`
- `regiao`
- `porte`
- `q`

### Receitas

```txt
GET /municipios/{municipioId}/receitas?exercicio=2025
GET /receitas?exercicio=2025&uf=AM&origem=FPM
```

Campos principais:

- municipioId;
- exercicio;
- origem;
- valor;
- fonteId.

### Despesas

```txt
GET /municipios/{municipioId}/despesas?exercicio=2025
GET /despesas?exercicio=2025&uf=AM&funcao=Saude
```

Campos principais:

- municipioId;
- exercicio;
- funcao;
- valor;
- fonteId.

### FPM

```txt
GET /municipios/{municipioId}/fpm
GET /fpm/ranking?exercicio=2025
```

Campos principais:

- municipioId;
- exercicio;
- fpm;
- receitaTotal;
- transferencias;
- dependenciaFiscal;
- classificacao.

### Contratos

```txt
GET /contratos
GET /municipios/{municipioId}/contratos
GET /contratos/fornecedores/pareto
```

Filtros:

- `municipioId`
- `uf`
- `categoria`
- `risco`
- `fornecedor`
- `status`

### Indicadores

```txt
GET /municipios/{municipioId}/indicadores
GET /indicadores?categoria=Saude&exercicio=2025
```

### Alertas

```txt
GET /alertas
GET /municipios/{municipioId}/alertas
```

Filtros:

- `severidade`
- `categoria`
- `uf`
- `regiao`
- `status`

### Rankings

```txt
GET /rankings?metric=score&scope=nacional
GET /rankings?metric=dependenciaFiscal&scope=estadual&uf=AM
GET /rankings?metric=saude&scope=regional&regiao=Norte
```

### Relatorios

```txt
GET /relatorios
POST /relatorios/gerar
GET /relatorios/{relatorioId}/download
```

## Erro Padrao

```json
{
  "code": "DATA_NOT_FOUND",
  "message": "Dados nao encontrados para a competencia solicitada.",
  "details": {
    "municipioId": "0001",
    "exercicio": 2025
  }
}
```

## Metadados de Resposta

Respostas analiticas devem incluir:

```json
{
  "data": {},
  "meta": {
    "competencia": "2025",
    "fontes": ["siconfi", "ibge"],
    "dataAtualizacao": "2026-06-02",
    "qualidade": "validado_com_observacoes"
  }
}
```

## Compatibilidade com Frontend Atual

Os schemas Zod em `src/lib/api/contracts.ts` sao a referencia inicial de
validacao no frontend. A API deve evoluir preservando esses contratos ou
versionando endpoints quando houver mudanca estrutural.

Depois da validacao, `src/lib/api/adapters.ts` converte o snapshot para blocos
canonicos por dominio. Campos opcionais devem poder ser omitidos pela API, mas
o adaptador sempre entrega arrays para o restante da aplicacao.
