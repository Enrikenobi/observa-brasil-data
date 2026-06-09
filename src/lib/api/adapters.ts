import { observaSnapshotSchema, type ObservaSnapshot } from "@/lib/api/contracts";
import type {
  Alerta,
  Contrato,
  ContratoMunicipal,
  DespesaMunicipal,
  FonteDados,
  IndicadorMunicipal,
  Municipio,
  ReceitaMunicipal,
  SerieHistoricaMunicipal,
} from "@/lib/observa-data";

type ApiRelatorio = ObservaSnapshot["relatorios"][number];

export type ApiDomainData = {
  alertas: Alerta[];
  composicaoDespesas: ObservaSnapshot["composicaoDespesas"];
  composicaoReceitas: ObservaSnapshot["composicaoReceitas"];
  contratos: Contrato[];
  contratosMunicipais: ContratoMunicipal[];
  despesasMunicipais: DespesaMunicipal[];
  fontesDados: FonteDados[];
  fpmSerie: ObservaSnapshot["fpmSerie"];
  indicadoresMunicipais: IndicadorMunicipal[];
  indicadoresSocio: ObservaSnapshot["indicadoresSocio"];
  municipios: Municipio[];
  receitasMunicipais: ReceitaMunicipal[];
  relatorios: ApiRelatorio[];
  serieReceitaDespesa: ObservaSnapshot["serieReceitaDespesa"];
  seriesHistoricasMunicipais: SerieHistoricaMunicipal[];
  metadata: ObservaSnapshot["metadata"];
};

export function parseObservaSnapshot(payload: unknown) {
  return observaSnapshotSchema.parse(payload);
}

export function adaptMunicipios(snapshot: ObservaSnapshot): Municipio[] {
  return snapshot.municipios;
}

export function adaptAlertas(snapshot: ObservaSnapshot): Alerta[] {
  return snapshot.alertas;
}

export function adaptContratos(snapshot: ObservaSnapshot): Contrato[] {
  return snapshot.contratos;
}

export function adaptFontesDados(snapshot: ObservaSnapshot): FonteDados[] {
  return snapshot.fontesDados ?? [];
}

export function adaptReceitasMunicipais(snapshot: ObservaSnapshot): ReceitaMunicipal[] {
  return snapshot.receitasMunicipais ?? [];
}

export function adaptDespesasMunicipais(snapshot: ObservaSnapshot): DespesaMunicipal[] {
  return snapshot.despesasMunicipais ?? [];
}

export function adaptIndicadoresMunicipais(snapshot: ObservaSnapshot): IndicadorMunicipal[] {
  return snapshot.indicadoresMunicipais ?? [];
}

export function adaptSeriesHistoricasMunicipais(
  snapshot: ObservaSnapshot,
): SerieHistoricaMunicipal[] {
  return snapshot.seriesHistoricasMunicipais ?? [];
}

export function adaptApiSnapshot(payload: unknown): ApiDomainData {
  const snapshot = parseObservaSnapshot(payload);

  return {
    alertas: adaptAlertas(snapshot),
    composicaoDespesas: snapshot.composicaoDespesas,
    composicaoReceitas: snapshot.composicaoReceitas,
    contratos: adaptContratos(snapshot),
    contratosMunicipais: snapshot.contratosMunicipais ?? [],
    despesasMunicipais: adaptDespesasMunicipais(snapshot),
    fontesDados: adaptFontesDados(snapshot),
    fpmSerie: snapshot.fpmSerie,
    indicadoresMunicipais: adaptIndicadoresMunicipais(snapshot),
    indicadoresSocio: snapshot.indicadoresSocio,
    municipios: adaptMunicipios(snapshot),
    receitasMunicipais: adaptReceitasMunicipais(snapshot),
    relatorios: snapshot.relatorios,
    serieReceitaDespesa: snapshot.serieReceitaDespesa,
    seriesHistoricasMunicipais: adaptSeriesHistoricasMunicipais(snapshot),
    metadata: snapshot.metadata,
  };
}
