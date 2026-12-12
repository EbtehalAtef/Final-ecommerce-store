const cell = (value) => {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
};

const toCsv = (columns, rows) => {
  const head = columns.map((c) => cell(c.title)).join(",");
  const body = rows.map((row) =>
    columns.map((c) => cell(c.value(row))).join(","),
  );
  return [head, ...body].join("\r\n") + "\r\n";
};

const sendCsv = (res, filename, csv) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="' + filename + '"',
  );
  res.status(200).send(csv);
};

module.exports = { toCsv, sendCsv, cell };
