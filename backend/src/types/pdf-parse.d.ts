declare module 'pdf-parse' {
  interface PDFPageData {
    getTextContent(options?: {
      normalizeWhitespace?: boolean;
      disableCombineTextItems?: boolean;
    }): Promise<{ items: { str: string; transform: number[] }[] }>;
  }
  interface PDFParseOptions {
    pagerender?: (pageData: PDFPageData) => Promise<string> | string;
    max?: number;
  }
  interface PDFParseResult {
    numpages: number;
    text: string;
  }
  function pdfParse(data: Buffer, options?: PDFParseOptions): Promise<PDFParseResult>;
  export = pdfParse;
}
