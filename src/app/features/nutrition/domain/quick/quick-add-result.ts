/**
 * Lo que creó un agregado rápido, con lo justo para deshacerlo: los ids de las comidas (un alimento
 * es una; un plato, una por ingrediente) o el id del registro de agua.
 */
export type QuickAddResult =
  | { readonly kind: 'meals'; readonly entryIds: readonly string[] }
  | { readonly kind: 'water'; readonly entryId: string };
