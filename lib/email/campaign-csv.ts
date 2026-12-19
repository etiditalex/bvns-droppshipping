// Read only the email column. Quoted fields may contain commas, quotes or line breaks.
export function parseAudience(csv: string) {
  const input = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const delimiter =
    input.split("\n", 1)[0].includes(";") &&
    !input.split("\n", 1)[0].includes(",")
      ? ";"
      : ",";
  let row: string[] = [],
    field = "",
    quoted = false,
    column = -1,
    invalid = 0,
    duplicates = 0;
  const emails = new Set<string>();
  for (let i = 0; i <= input.length; i++) {
    const c = input[i] ?? "\n";
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        field += '"';
        i++;
        continue;
      }
      if (!quoted && field.trim())
        throw Error("Check the quotation marks in your CSV.");
      quoted = !quoted;
      continue;
    }
    if (quoted || (c !== delimiter && c !== "\n")) {
      field += c;
      continue;
    }
    row.push(field.trim());
    field = "";
    if (c !== delimiter) {
      if (row.some(Boolean)) {
        if (column < 0) {
          column = row.findIndex((v) =>
            /^e[ -]?mail([ _-]?address)?$/i.test(v),
          );
          if (column >= 0) {
            row = [];
            continue;
          }
          if (row.length !== 1 || !row[0].includes("@"))
            throw Error("Include an email column in the first row.");
          column = 0;
        }
        const address = row[column]?.toLowerCase() || "";
        if (
          address.length > 200 ||
          !/^[a-z0-9_+-]+(?:[.'][a-z0-9_+-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(
            address,
          )
        )
          invalid++;
        else if (emails.has(address)) duplicates++;
        else emails.add(address);
        if (emails.size > 5000)
          throw Error("Use up to 5,000 unique contacts per campaign.");
      }
      row = [];
    }
  }
  if (quoted) throw Error("Unclosed quoted field in CSV.");
  if (!emails.size) throw Error("No valid email addresses found.");
  return { addresses: [...emails], invalid, duplicates };
}
