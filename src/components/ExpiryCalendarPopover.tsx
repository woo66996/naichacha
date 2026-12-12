import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildCalendarMonthGrid } from '../utils/recallFormatters';

interface ExpiryCalendarPopoverProps {
  calendarYear: number;
  setCalendarYear: React.Dispatch<React.SetStateAction<number>>;
  calendarMonth: number;
  setCalendarMonth: React.Dispatch<React.SetStateAction<number>>;
  homeBestBeforeInput: string;
  setHomeBestBeforeInput: (val: string) => void;
  homeHint: string | null;
  setHomeHint: (val: string | null) => void;
  setShowExpiryCalendarPopover: (show: boolean) => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export const ExpiryCalendarPopover: React.FC<ExpiryCalendarPopoverProps> = ({
  calendarYear,
  setCalendarYear,
  calendarMonth,
  setCalendarMonth,
  homeBestBeforeInput,
  setHomeBestBeforeInput,
  homeHint,
  setHomeHint,
  setShowExpiryCalendarPopover
}) => {
  const { leadingEmptyCount, days } = buildCalendarMonthGrid(
    calendarYear,
    calendarMonth
  );

  return (
    <div
      data-testid="home-best-before-calendar-popover"
      className="mt-2 p-3.5 rounded-[var(--radius-lg)] bg-[var(--card)] border border-[var(--line-strong)] shadow-lg space-y-3 z-30"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <select
            aria-label="选择年份"
            data-testid="calendar-year-select"
            value={calendarYear}
            onChange={(e) => setCalendarYear(Number(e.target.value))}
            className="px-2 py-1 text-[13px] font-medium rounded-[var(--radius-xs)] border border-[var(--line)] bg-[var(--surface-sunken)] text-[var(--ink)] cursor-pointer"
          >
            {Array.from({ length: 11 }, (_, idx) => 2021 + idx).map((yr) => (
              <option key={yr} value={yr}>
                {yr} 年
              </option>
            ))}
          </select>
          <select
            aria-label="选择月份"
            data-testid="calendar-month-select"
            value={calendarMonth}
            onChange={(e) => setCalendarMonth(Number(e.target.value))}
            className="px-2 py-1 text-[13px] font-medium rounded-[var(--radius-xs)] border border-[var(--line)] bg-[var(--surface-sunken)] text-[var(--ink)] cursor-pointer"
          >
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((mo) => (
              <option key={mo} value={mo}>
                {mo} 月
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="上个月"
            onClick={() => {
              if (calendarMonth === 1) {
                setCalendarYear((y) => Math.max(2021, y - 1));
                setCalendarMonth(12);
              } else {
                setCalendarMonth((m) => m - 1);
              }
            }}
            className="p-1 rounded-[var(--radius-xs)] border border-[var(--line)] hover:bg-[var(--surface-hover)] text-[var(--ink)] cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="下个月"
            onClick={() => {
              if (calendarMonth === 12) {
                setCalendarYear((y) => Math.min(2031, y + 1));
                setCalendarMonth(1);
              } else {
                setCalendarMonth((m) => m + 1);
              }
            }}
            className="p-1 rounded-[var(--radius-xs)] border border-[var(--line)] hover:bg-[var(--surface-hover)] text-[var(--ink)] cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--muted)] font-medium">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {Array.from({ length: leadingEmptyCount }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {days.map(({ day, formatted }) => {
          const isSelected = homeBestBeforeInput.trim() === formatted;
          return (
            <button
              key={day}
              type="button"
              data-testid={`calendar-day-${day}`}
              onClick={() => {
                setHomeBestBeforeInput(formatted);
                if (homeHint) setHomeHint(null);
                setShowExpiryCalendarPopover(false);
              }}
              className={`py-1.5 text-[13px] tabular-nums rounded-[var(--radius-xs)] transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--brand)] text-[var(--on-brand)] font-semibold'
                  : 'text-[var(--ink)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[var(--line)] text-[12px]">
        <button
          type="button"
          onClick={() => {
            setHomeBestBeforeInput('');
            setShowExpiryCalendarPopover(false);
          }}
          className="spec-btn-link !text-[12px] !text-[var(--muted)] hover:!text-[var(--ink)]"
        >
          清空日期
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="calendar-today-btn"
            onClick={() => {
              const today = '2026-11-04';
              setHomeBestBeforeInput(today);
              setShowExpiryCalendarPopover(false);
            }}
            className="spec-btn-link !text-[12px]"
          >
            今天
          </button>
          <button
            type="button"
            onClick={() => setShowExpiryCalendarPopover(false)}
            className="spec-btn-link !text-[12px] !text-[var(--body-soft)]"
          >
            收起
          </button>
        </div>
      </div>
    </div>
  );
};
