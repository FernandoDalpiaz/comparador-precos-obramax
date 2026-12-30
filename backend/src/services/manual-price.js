// Valores da planilha são referências declaradas pelo usuário, não cotações online.
export function parseObramaxPrice(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    const rounded = Math.round(value * 100) / 100;
    return Number.isFinite(rounded) && rounded > 0 ? rounded : null;
  }
  const text = String(value ?? '').trim().replace(/^R\$\s*/i, '').replace(/\s/g, '');
  if (!text) return null;
  let normalized;
  if (/^\d+(?:,\d{1,2})?$/.test(text) || /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(text)) {
    normalized = text.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(text)) {
    normalized = text;
  } else return null;
  const price = Number(normalized);
  return Number.isFinite(price) && price > 0 ? price : null;
}
