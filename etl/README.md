# ETL de dados públicos

Gera `public/data/snapshot.json`, no formato do contrato `/snapshot`
(`src/lib/api/contracts.ts`), a partir de fontes abertas e sem chave de acesso.
A chave de todos os registros é o **código IBGE de 7 dígitos** do município.

| Fonte | O que entra | Endpoint |
| --- | --- | --- |
| IBGE Localidades | nome, UF, região, código | `servicodados.ibge.gov.br/api/v1/localidades` |
| IBGE Agregados 6579 | população estimada (último ano) | `/api/v3/agregados/6579/.../variaveis/9324` |
| IBGE Agregados 5938 | PIB a preços correntes (último ano); o per capita usa a população do mesmo ano (estimativa ou Censo 2022) | `/api/v3/agregados/5938/.../variaveis/37` |
| SICONFI DCA Anexo I-C | receita líquida por origem (FPM, ICMS, IPTU, ISS, Fundeb, SUS…) | `apidatalake.tesouro.gov.br/ords/siconfi/tt/dca` |
| SICONFI DCA Anexo I-E | despesa empenhada por função | idem |
| SICONFI extrato de entregas | pontualidade de RREO, RGF, DCA e MSC (campo `transparencia`) | `.../tt/extrato_entregas` |
| Tesouro Transparente | FPM mensal creditado e bruto (antes da retenção do Fundeb) | CSV mensal do dataset "Transferências Constitucionais para Municípios" |

## Rodar

```bash
cd etl
python -m unittest discover -s tests -t .
python -m observa_etl --out ../public/data/snapshot.json        # todos os municípios
python -m observa_etl --limite 3 --out /tmp/snapshot.json       # teste rápido
```

Só usa a biblioteca padrão do Python 3.12. As respostas ficam em `etl/.cache`
(ignorado pelo git) para reexecuções rápidas.

Os municípios monitorados estão em `municipios.json` (nome + UF; o ETL resolve
o código IBGE e falha se não achar).

## Agendamento

`.github/workflows/etl.yml` roda no dia 10 de cada mês (e manualmente em
Actions → "ETL dados públicos" → Run workflow) e faz commit do snapshot na
branch. Na `main`, esse commit dispara o deploy da Vercel.

## O que ainda é simulado

A lista fica em `metadata.camposSimulados` e aparece no aviso do site:
IDHM, IDEB, mortalidade infantil, cobertura vacinal, eficiência, score
municipal e contratos. No snapshot real, `idh` e `eficiencia` vêm `null` e
contratos e alertas fixos vêm vazios; os alertas exibidos são derivados das
regras analíticas sobre os dados reais.

## Decisões de cálculo

- Receita: realizada bruta menos deduções (Fundeb e outras), exceto intraorçamentária.
- Despesa: empenhada, exceto intraorçamentária. Funções 15, 16 e 17 viram
  "Infraestrutura"; o que não tem categoria própria vai para "Outras".
  "Pessoal" não é função orçamentária e não aparece no snapshot real.
- Exercício: o mais recente com DCA entregue (tenta o ano passado primeiro).
- Brasília fica de fora porque o DF presta contas ao SICONFI como estado.
