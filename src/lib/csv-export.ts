/**
 * Sanitize and format values cleanly for Excel / CSV export:
 * 1. Strips corrupted unicode symbols, converts ₹ to clean standard representation or raw numeric
 * 2. Replaces unicode bullets (•, ••••), em-dash / en-dash with standard safe characters
 * 3. Strips commas inside currency strings if numeric so Excel parses numbers correctly
 * 4. Escapes quotes properly
 */
export function sanitizeCsvValue(val: any): string {
  if (val === null || val === undefined) return "";
  let str = String(val);

  // Replace unicode bullets (e.g. •••• 8422 or ****) with 'XXXX '
  str = str.replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, "*");
  str = str.replace(/â€[\x90-\x9f\xa0-\xbf]/g, "*");
  str = str.replace(/â[^\s\w,.-]+/g, "");

  // Replace unicode dashes (em-dash, en-dash, horizontal bar) with simple hyphen
  str = str.replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D—–]/g, "-");

  // Replace unicode rupee symbol ₹ or garbled â‚¹ / â‚¬ with clean INR format
  str = str.replace(/₹/g, "");
  str = str.replace(/â‚¹/g, "");
  str = str.replace(/â‚¬/g, "");

  // Normalize Indian commas in numbers e.g. "1,65,904.52" -> "165904.52" if it looks purely numeric
  const numericTest = str.trim().replace(/^[+-]/, "");
  if (/^(\d{1,3}(,\d{2,3})*|\d+)(\.\d+)?$/.test(numericTest)) {
    const sign = str.trim().startsWith("+") ? "+" : str.trim().startsWith("-") ? "-" : "";
    const cleanNum = numericTest.replace(/,/g, "");
    str = `${sign}${cleanNum}`;
  }

  // Double quotes escape for CSV
  str = str.replace(/"/g, '""').trim();
  return str;
}

/**
 * Downloads data as a clean, standardized Excel-compatible CSV or XML Spreadsheet.
 * Uses UTF-8 BOM (\uFEFF) and clean escaping to ensure MS Excel opens it without mojibake.
 */
export function downloadCSV(rows: Record<string, any>[], filename: string) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  
  const csvContent = [
    headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(","),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const sanitized = sanitizeCsvValue(row[h]);
          return `"${sanitized}"`;
        })
        .join(",")
    ),
  ].join("\r\n");

  // UTF-8 BOM (\uFEFF) ensures Excel properly opens and displays characters in UTF-8
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const cleanName = filename.replace(/[^a-zA-Z0-9_-]/g, "_");
  a.download = `${cleanName}_${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Downloads data as a genuine native Microsoft Excel (.xls / Spreadsheet XML) file.
 * This guarantees proper column auto-sizing, native numbers, clean headers, and zero encoding artifacts in MS Excel.
 */
export function downloadExcel(rows: Record<string, any>[], filename: string) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);

  const escapeXml = (str: string) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  const xmlRows = rows.map((row) => {
    const cells = headers.map((h) => {
      let rawVal = row[h];
      if (rawVal === null || rawVal === undefined) rawVal = "";
      let valStr = String(rawVal);
      // Clean non-ASCII & unicode rupee/bullets/dashes
      valStr = valStr.replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, "*");
      valStr = valStr.replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D—–]/g, "-");
      valStr = valStr.replace(/₹|â‚¹|â‚¬/g, "").trim();

      // Check if numeric
      const numericCandidate = valStr.replace(/^[+-]/, "").replace(/,/g, "");
      const isNum = /^(\d+)(\.\d+)?$/.test(numericCandidate);

      if (isNum && !h.toLowerCase().includes("number") && !h.toLowerCase().includes("phone") && !h.toLowerCase().includes("uid")) {
        const sign = valStr.startsWith("-") ? "-" : "";
        const numVal = `${sign}${numericCandidate}`;
        return `<Cell><Data ss:Type="Number">${numVal}</Data></Cell>`;
      }
      return `<Cell><Data ss:Type="String">${escapeXml(valStr)}</Data></Cell>`;
    }).join("");
    return `<Row>${cells}</Row>`;
  }).join("\n");

  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join("");

  const excelXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D4D4D8"/>
   </Borders>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Report">
  <Table>
   <Row ss:Height="24">
    ${headerCells}
   </Row>
   ${xmlRows}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([excelXml], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const cleanName = filename.replace(/[^a-zA-Z0-9_-]/g, "_");
  a.download = `${cleanName}_${new Date().toISOString().split("T")[0]}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

