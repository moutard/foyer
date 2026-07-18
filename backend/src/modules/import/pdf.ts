import pdfParse from 'pdf-parse';

/**
 * Extracts text while preserving column layout: text items are grouped by their
 * vertical position (a row) and sorted by horizontal position, cells joined with
 * " | ". A naive flat extraction concatenates columns ("167AIR LIQUIDE",
 * "173,2828 937,76") which even an LLM can't disambiguate; this keeps figures
 * cleanly separated.
 */
export async function extractLayoutText(buffer: Buffer): Promise<string> {
  const result = await pdfParse(buffer, {
    pagerender: async (pageData) => {
      const content = await pageData.getTextContent({ disableCombineTextItems: true });
      const rows = new Map<number, { x: number; s: string }[]>();
      for (const item of content.items) {
        if (!item.str.trim()) continue;
        const y = Math.round(item.transform[5]!);
        const cells = rows.get(y) ?? [];
        cells.push({ x: item.transform[4]!, s: item.str });
        rows.set(y, cells);
      }
      return Array.from(rows.keys())
        .sort((a, b) => b - a)
        .map((y) =>
          rows
            .get(y)!
            .sort((a, b) => a.x - b.x)
            .map((c) => c.s.trim())
            .filter(Boolean)
            .join(' | '),
        )
        .join('\n');
    },
  });
  return result.text;
}
