const SOURCE = "https://raw.githubusercontent.com/datasets/commodity-prices/main/data/commodity-prices.csv";

const SERIES = [
  { id: "robusta", name: "Cà phê Robusta", column: "Coffee Robusta", unit: "US cent/pound", proxy: "Giá tham chiếu bình quân tháng; không phải hợp đồng ICE RC" },
  { id: "iron-ore", name: "Quặng sắt 62% Fe", column: "China import Iron Ore Fines 62% FE spot", unit: "USD/tấn", proxy: "Giá quặng sắt giao ngay; không phải hợp đồng SGX FEF" },
  { id: "palm-oil", name: "Dầu cọ", column: "Palm oil", unit: "USD/tấn", proxy: "Giá tham chiếu bình quân tháng; không phải hợp đồng BMD MPO" },
  { id: "rubber", name: "Cao su", column: "Rubber", unit: "US cent/kg", proxy: "Chỉ số/giá cao su tổng hợp; không phân biệt RSS3 và TSR20" },
  { id: "white-sugar-proxy", name: "Đường (giá tự do)", column: "Sugar Free Market", unit: "US cent/pound", proxy: "Giá đường thị trường tự do; không khẳng định là hợp đồng đường trắng ICE Europe" },
  { id: "cocoa", name: "Ca cao", column: "Cocoa beans", unit: "USD/tấn", proxy: "Giá hạt ca cao tham chiếu bình quân tháng" },
  { id: "aluminum", name: "Nhôm", column: "Aluminum", unit: "USD/tấn", proxy: "Giá nhôm tham chiếu bình quân tháng; không phải OHLC hợp đồng" },
  { id: "copper", name: "Đồng", column: "Copper", unit: "USD/tấn", proxy: "Giá đồng tham chiếu bình quân tháng" }
];

function parseCsv(text) {
  const rows = [];
  let row = [], value = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (c === '"' && quoted && next === '"') { value += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { row.push(value); value = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && next === "\n") i++;
      row.push(value);
      if (row.some(cell => cell.trim())) rows.push(row);
      row = []; value = "";
    } else value += c;
  }
  row.push(value);
  if (row.some(cell => cell.trim())) rows.push(row);
  return rows;
}

module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "CommodityRadarAI/1.0" } });
    if (!response.ok) throw new Error("Public benchmark source HTTP " + response.status);
    const rows = parseCsv(await response.text());
    if (rows.length < 2) throw new Error("Benchmark CSV is empty");
    const headers = rows[0].map(value => value.trim());
    const dateIndex = headers.indexOf("Date");
    if (dateIndex < 0) throw new Error("Missing Date column");
    const latestById = {};
    const series = SERIES.map(item => {
      const columnIndex = headers.indexOf(item.column);
      if (columnIndex < 0) {
        latestById[item.id] = { ...item, status: "COLUMN_NOT_FOUND", observations: [] };
        return latestById[item.id];
      }
      const observations = [];
      for (const row of rows.slice(1)) {
        const date = (row[dateIndex] || "").trim();
        const raw = (row[columnIndex] || "").trim();
        const value = raw === "" || raw.toLowerCase() === "nan" ? null : Number(raw);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || value === null || !Number.isFinite(value) || value <= 0) continue;
        observations.push({ date, value });
      }
      observations.sort((a, b) => a.date.localeCompare(b.date));
      const trimmed = observations.slice(-60);
      const lastDate = trimmed.at(-1)?.date || null;
      const ageDays = lastDate ? Math.floor((Date.now() - Date.parse(lastDate + "T00:00:00Z")) / 86400000) : null;
      const status = !trimmed.length ? "NO_VALID_OBSERVATIONS" : ageDays > 90 ? "STALE_HISTORICAL_PROXY" : "AVAILABLE_MONTHLY_PROXY";
      const result = { id: item.id, name: item.name, sourceColumn: item.column, unit: item.unit, proxy: item.proxy, status, frequency: "MONTHLY", count: trimmed.length, firstDate: trimmed[0]?.date || null, lastDate, ageDays, observations: trimmed };
      latestById[item.id] = result;
      return result;
    });
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    const dataAsOf = series.map(item => item.lastDate).filter(Boolean).sort().at(-1) || null;
    return res.status(200).json({ ok: true, source: SOURCE, sourceName: "datasets/commodity-prices (public CSV)", frequency: "MONTHLY", maxObservationsPerSeries: 60, dataAsOf, disclaimer: "Dữ liệu tham chiếu bình quân tháng. Không phải OHLCV hợp đồng tương lai, không dùng làm tín hiệu vào lệnh ngày/4H/1H/15M.", series });
  } catch (error) {
    return res.status(502).json({ ok: false, error: error.message, source: SOURCE });
  }
};
