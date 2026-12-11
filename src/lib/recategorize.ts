/**
 * Recategorizar gastos ya guardados que están en "Otros" o sin categoría,
 * aplicando las reglas aprendidas del usuario y las palabras clave genéricas.
 *
 * Solo PROPONE cambios; la interfaz los enseña y el usuario confirma.
 * Nunca toca gastos que ya tienen una categoría distinta de "Otros".
 */
import { categoriaPorReglas, CategoryRule } from './categoryRules';
import { categorizarGasto } from './bankParsing';
import { normalizar } from './fixedCharges';

export interface GastoParaRecategorizar {
  id: string;
  name: string;
  amount: number;
  created_at: string;
  category_id?: string | null;
  is_recurring: boolean;
  is_payment_record?: boolean;
}

export interface PropuestaCategoria {
  id: string;
  name: string;
  amount: number;
  created_at: string;
  nueva: string;               // nombre de la categoría propuesta
  /**
   * De dónde sale la propuesta:
   *  - 'regla': una regla tuya (category_rules)
   *  - 'palabra': palabras clave genéricas
   *  - 'bizum': Bizum enviado → Ocio. Es solo una sugerencia: la interfaz
   *    la muestra DESMARCADA para que la revises (no todos son Ocio).
   */
  origen: 'regla' | 'palabra' | 'bizum';
}

const OTROS = normalizar('Otros');

export const proponerRecategorizacion = (
  gastos: GastoParaRecategorizar[],
  categorias: { id: string; name: string }[],
  reglas: CategoryRule[],
): PropuestaCategoria[] => {
  const nombrePorId = new Map(categorias.map(c => [c.id, normalizar(c.name)]));
  const res: PropuestaCategoria[] = [];

  for (const g of gastos) {
    if (g.is_recurring || g.is_payment_record) continue;
    const actual = g.category_id ? nombrePorId.get(g.category_id) : undefined;
    // Solo los que están sin categoría (o con una categoría que ya no existe) o en "Otros".
    if (actual && actual !== OTROS) continue;

    const base = { id: g.id, name: g.name, amount: g.amount, created_at: g.created_at };
    const porRegla = categoriaPorReglas(g.name, reglas);
    if (porRegla && normalizar(porRegla) !== OTROS) {
      res.push({ ...base, nueva: porRegla, origen: 'regla' });
      continue;
    }
    if (/^\s*bizum\b/i.test(g.name)) {
      res.push({ ...base, nueva: 'Ocio', origen: 'bizum' });
      continue;
    }
    const nueva = categorizarGasto(g.name).categoria;
    if (!nueva || normalizar(nueva) === OTROS) continue;
    res.push({ ...base, nueva, origen: 'palabra' });
  }
  // Primero las seguras (regla/palabra), después los Bizums a revisar; dentro, de más reciente a más antiguo.
  const peso = (p: PropuestaCategoria) => (p.origen === 'bizum' ? 1 : 0);
  return res.sort((a, b) => peso(a) - peso(b) || b.created_at.localeCompare(a.created_at));
};
