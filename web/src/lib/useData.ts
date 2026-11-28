import { useEffect, useState } from "react";
import { loadReplay, loadResults, type ReplayData, type ResultRow } from "./data";

let replayCache: Promise<ReplayData> | null = null;
let resultsCache: Promise<ResultRow[]> | null = null;

export function useReplay() {
  const [data, setData] = useState<ReplayData | null>(null);
  useEffect(() => {
    replayCache ??= loadReplay();
    replayCache.then(setData);
  }, []);
  return data;
}

export function useResults() {
  const [rows, setRows] = useState<ResultRow[]>([]);
  useEffect(() => {
    resultsCache ??= loadResults();
    resultsCache.then(setRows);
  }, []);
  return rows;
}
