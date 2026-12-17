"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isValidCivilDate } from "@/lib/finance/calculations";
import {
  addMonths,
  civilParts,
  formatLongDate,
  formatMonthYear,
  monthGrid,
} from "@/lib/finance/dates";
import { BRAZIL_TIME_ZONE, civilToday } from "@/lib/finance/snapshots";

const DATE_EVENT = "ff-selected-date";
const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(DATE_EVENT, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(DATE_EVENT, listener);
  };
}

function readSelectedDate() {
  const today = civilToday(BRAZIL_TIME_ZONE);
  const param = new URLSearchParams(window.location.search).get("date");
  return param && isValidCivilDate(param) ? param : today;
}

export function useSelectedDate() {
  return useSyncExternalStore(subscribe, readSelectedDate, () => "");
}

export function selectDate(date: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("date", date);
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(DATE_EVENT));
}

export function DateSelector({ date }: { date: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(date);
  const today = date ? civilToday(BRAZIL_TIME_ZONE) : "";
  const monthDays = date ? monthGrid(visibleMonth || date) : [];
  const visible = visibleMonth ? civilParts(visibleMonth) : null;

  useEffect(() => {
    if (!open) return;
    function closeOnOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [open]);

  if (!date) {
    return <p className="text-sm text-zinc-500">Carregando a data…</p>;
  }

  function choose(next: string) {
    selectDate(next);
    setVisibleMonth(next);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative flex flex-col gap-2">
      <span className="text-sm text-zinc-400">Data</span>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => choose(addMonths(date, -1))}
          className="h-10 w-10 rounded-md border border-zinc-800 text-zinc-200"
        >
          ‹
        </button>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setVisibleMonth(date);
            setOpen((current) => !current);
          }}
          className="h-10 min-w-56 rounded-md border border-zinc-800 px-4 text-left text-sm text-zinc-100"
        >
          {formatLongDate(date)}
        </button>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => choose(addMonths(date, 1))}
          className="h-10 w-10 rounded-md border border-zinc-800 text-zinc-200"
        >
          ›
        </button>
        <button
          type="button"
          onClick={() => choose(today)}
          className="h-10 rounded-md border border-zinc-800 px-3 text-sm text-zinc-200"
        >
          Hoje
        </button>
      </div>
      {open && visible ? (
        <div className="absolute right-0 top-full z-20 mt-2 w-80 rounded-lg border border-zinc-800 bg-zinc-950 p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Mês anterior do calendário"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, -1))}
              className="h-8 w-8 rounded-md text-zinc-200"
            >
              ‹
            </button>
            <p className="text-sm font-medium text-zinc-100">
              {formatMonthYear(visibleMonth)}
            </p>
            <button
              type="button"
              aria-label="Próximo mês do calendário"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, 1))}
              className="h-8 w-8 rounded-md text-zinc-200"
            >
              ›
            </button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-zinc-500">
            {WEEKDAYS.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {monthDays.map((day) => {
              const parts = civilParts(day);
              const inMonth = parts.month === visible.month;
              const selected = day === date;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => choose(day)}
                  className={`h-8 rounded-md text-sm ${
                    selected
                      ? "bg-zinc-50 font-medium text-zinc-950"
                      : inMonth
                        ? "text-zinc-100"
                        : "text-zinc-600"
                  }`}
                >
                  {parts.day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
