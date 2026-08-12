export interface CalendarEventItem {
  date: string;
  title: string;
  source: "forexfactory" | "gdelt";
  impact: string | null;
  country: string | null;
  inVegaWindow: boolean;
}

export interface CalendarResponse {
  today: string;
  windowEnd: string;
  vegaWindowEnd: string | null;
  events: CalendarEventItem[];
  warnings: string[];
}

export interface GexResponse {
  ticker: string;
  expiration: string;
  daysToExpiry: number;
  spot: number;
  strikes: number[];
  callGex: number[];
  putGex: number[];
  netGex: number[];
  flipStrike: number | null;
  totalGex: number;
  ivRank: number;
  ivRankIsMocked: boolean;
  currentIv: number;
  skew25d: number | null;
  dataSource: "tradier" | "yfinance";
  warnings: string[];
}
