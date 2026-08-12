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

export interface CpiImpliedMove {
  nextCpiDate: string;
  referenceMonth: string;
  expiration: string;
  spot: number;
  straddlePrice: number;
  impliedMovePct: number;
}

export interface CpiHistoricalMove {
  date: string;
  referenceMonth: string;
  movePct: number;
}

export interface CpiMoveResponse {
  ticker: string;
  impliedMove: CpiImpliedMove | null;
  historicalMoves: CpiHistoricalMove[];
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
  ivRankSource: string;
  currentIv: number;
  skew25d: number | null;
  dataSource: "tradier" | "yfinance";
  warnings: string[];
}
