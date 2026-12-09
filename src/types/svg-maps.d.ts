// Tipos do pacote @svg-maps/brazil (o pacote referencia svg-maps__common, que não vem junto).
declare module "@svg-maps/brazil" {
  const map: {
    label: string;
    viewBox: string;
    locations: Array<{ id: string; name: string; path: string }>;
  };
  export default map;
}
