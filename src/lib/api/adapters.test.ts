import { describe, expect, it } from "vitest";

import { adaptApiSnapshot, parseObservaSnapshot } from "@/lib/api/adapters";
import { makeSnapshotFixture } from "@/lib/api/test-fixtures";

describe("API snapshot adapters", () => {
  it("validates and adapts a complete snapshot", () => {
    const snapshot = makeSnapshotFixture({
      fontesDados: [
        {
          id: "siconfi",
          nome: "SICONFI",
          orgao: "Tesouro Nacional",
          periodicidade: "Bimestral",
          ultimaAtualizacao: "2026-06-02",
        },
      ],
      receitasMunicipais: [
        {
          exercicio: 2026,
          fonteId: "siconfi",
          municipioId: "1302603",
          origem: "FPM",
          valor: 220,
        },
      ],
    });

    const adapted = adaptApiSnapshot(snapshot);

    expect(adapted.municipios).toHaveLength(1);
    expect(adapted.fontesDados).toHaveLength(1);
    expect(adapted.metadata.cobertura).toBe("Completa");
    expect(adapted.receitasMunicipais[0]?.origem).toBe("FPM");
  });

  it("normalizes optional domain arrays to empty arrays", () => {
    const adapted = adaptApiSnapshot(makeSnapshotFixture());

    expect(adapted.fontesDados).toEqual([]);
    expect(adapted.receitasMunicipais).toEqual([]);
    expect(adapted.despesasMunicipais).toEqual([]);
    expect(adapted.contratosMunicipais).toEqual([]);
    expect(adapted.indicadoresMunicipais).toEqual([]);
    expect(adapted.seriesHistoricasMunicipais).toEqual([]);
  });

  it("rejects structurally invalid payloads", () => {
    expect(() =>
      parseObservaSnapshot(
        makeSnapshotFixture({
          municipios: [
            {
              ...makeSnapshotFixture().municipios[0],
              uf: "Amazonas",
            },
          ],
        }),
      ),
    ).toThrow();
  });
});
