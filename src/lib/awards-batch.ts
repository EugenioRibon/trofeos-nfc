/**
 * Alta de premios en lote desde texto: una línea por premio, campos separados
 * por «;» o tabulador: premio; premiado; cargo o entidad; categoría.
 * Compartido por el servidor (acción) y el cliente (vista previa).
 */
export interface BatchRow {
  title: string;
  recipientName: string;
  recipientTitle?: string;
  category?: string;
}

export function parseAwardLines(text: string): { rows: BatchRow[]; skipped: number } {
  const rows: BatchRow[] = [];
  let skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split(/\t|;/).map((p) => p.trim());
    const [title, recipientName, recipientTitle, category] = parts;
    if (!title || !recipientName) {
      skipped += 1;
      continue;
    }
    rows.push({
      title,
      recipientName,
      recipientTitle: recipientTitle || undefined,
      category: category || undefined,
    });
  }
  return { rows, skipped };
}
