import { createServerFn } from "@tanstack/react-start";

import { buscaContratosFiltroSchema } from "../busca-contratos";
import { buscarContratos } from "../busca-contratos.server";

export const buscarContratosFn = createServerFn({ method: "GET" })
  .inputValidator(buscaContratosFiltroSchema)
  .handler(({ data }) => buscarContratos(data));
