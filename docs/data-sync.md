# Sincronizacao de Dados

Este documento define como o Observa Brasil deve importar, normalizar, validar e
publicar dados publicos municipais antes da integracao com APIs reais.

## Objetivo

Transformar bases publicas heterogeneas em um modelo canonico unico para:

- perfis municipais;
- receitas e despesas por exercicio;
- FPM e demais transferencias;
- contratos e fornecedores;
- indicadores sociais e economicos;
- score municipal;
- alertas analiticos;
- relatorios.

As telas nao devem consumir bases externas diretamente. Toda fonte oficial deve
passar por ingestao, validacao, normalizacao e versionamento.

## Selecao de Fonte no Frontend

O frontend deve alternar origem por variavel publica:

```txt
VITE_OBSERVA_DATA_SOURCE=mock
VITE_OBSERVA_API_URL=
```

- `mock`: usa dados demonstrativos locais.
- `api`: prepara a UI para consumir API real e exige `VITE_OBSERVA_API_URL`.

Ate a migracao dos hooks para consultas assincronas, `api` deve operar com
fallback local explicito para preservar a demo e evitar telas quebradas.

## Fontes Prioritarias

| Fonte                   | Uso                                   | Periodicidade alvo      | Camada             |
| ----------------------- | ------------------------------------- | ----------------------- | ------------------ |
| SICONFI / STN           | receitas, despesas, RREO, RGF, fiscal | bimestral/quadrimestral | fiscal             |
| IBGE Cidades            | populacao, PIB, territorio, regiao    | anual                   | municipal/economia |
| DATASUS                 | saude, mortalidade, cobertura         | mensal/anual            | social             |
| INEP                    | IDEB e indicadores educacionais       | anual/bienal            | social             |
| Portal da Transparencia | contratos, fornecedores, repasses     | mensal                  | contratos          |
| Portais municipais      | transparencia local, licitacoes       | mensal                  | transparencia      |

## Pipeline

1. **Descoberta**
   - registrar fonte, URL, formato, competencia e responsavel;
   - registrar requisitos de autenticacao, limites e paginacao.

2. **Ingestao**
   - baixar arquivos ou consultar APIs oficiais;
   - salvar payload bruto em area de staging;
   - registrar hash, data de coleta e parametros da consulta.

3. **Normalizacao**
   - padronizar codigos IBGE, UF, municipio e competencia;
   - converter moeda, numeros, datas e categorias;
   - mapear rubricas oficiais para categorias canonicas.

4. **Validacao**
   - validar schema;
   - detectar nulos em campos obrigatorios;
   - conferir totais agregados;
   - comparar competencia anterior para detectar saltos extremos;
   - registrar divergencias entre fontes.

5. **Persistencia**
   - gravar dados normalizados;
   - manter historico por exercicio/competencia;
   - versionar cargas e permitir reprocessamento.

6. **Derivacao Analitica**
   - calcular indicadores fiscais;
   - calcular score municipal;
   - gerar alertas;
   - atualizar rankings, mapas e relatorios.

7. **Publicacao**
   - expor API para o frontend;
   - incluir metadados de fonte, competencia e qualidade;
   - impedir que dados sem validacao alimentem indicadores oficiais.

## Modelo Canonico

Entidades principais:

- `Municipio`
- `FonteDados`
- `ReceitaMunicipal`
- `DespesaMunicipal`
- `ContratoMunicipal`
- `Fornecedor`
- `IndicadorMunicipal`
- `SerieHistoricaMunicipal`
- `ScoreMunicipal`
- `AlertaAnalitico`
- `RelatorioAnalitico`
- `CargaDados`
- `QualidadeDados`

## Qualidade de Dados

Cada carga deve registrar:

- fonte;
- competencia;
- data de coleta;
- data de publicacao da fonte;
- status da validacao;
- quantidade de registros;
- erros de schema;
- divergencias;
- observacoes;
- hash do payload bruto.

Status sugeridos:

- `pendente`
- `validado`
- `validado_com_observacoes`
- `rejeitado`
- `reprocessado`

## Regras de Atualizacao

| Dado                | Frequencia               | Observacao                |
| ------------------- | ------------------------ | ------------------------- |
| Receitas/despesas   | bimestral                | depende de RREO/SICONFI   |
| RGF/LRF             | quadrimestral            | limites fiscais           |
| Contratos           | mensal                   | pode variar por municipio |
| Indicadores sociais | anual/bienal             | IBGE, DATASUS, INEP       |
| Score municipal     | apos carga validada      | recalculo versionado      |
| Alertas             | apos recalculo analitico | regras auditaveis         |

## Tratamento de Inconsistencias

Quando fontes divergirem:

1. preservar os valores de cada fonte;
2. registrar a divergencia em `QualidadeDados`;
3. aplicar regra de precedencia documentada;
4. exibir observacao ao usuario quando o indicador for impactado;
5. impedir que IA explicativa ignore a divergencia.

## IA Explicativa

A IA so deve responder usando:

- dados normalizados e validados;
- indicadores derivados versionados;
- alertas gerados pelo motor analitico;
- metadados de fonte e competencia.

Nao deve responder com estimativas externas nem conhecimento nao armazenado na
plataforma.

## Sequencia Recomendada

1. Implementar banco e tabelas canonicas.
2. Implementar ingestao inicial de municipios/IBGE.
3. Implementar ingestao fiscal SICONFI.
4. Implementar receitas/despesas por municipio.
5. Implementar FPM e transferencias.
6. Implementar contratos e fornecedores.
7. Implementar indicadores sociais.
8. Recalcular score e alertas.
9. Expor API validada ao frontend.
10. Substituir mocks pela camada de dados remota.
