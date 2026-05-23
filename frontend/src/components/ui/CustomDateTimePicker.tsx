'use client';

import { useState } from 'react';
import { Calendar, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTHS, DAYS } from '@/lib/constants';

type DateTimeValue = {
  date: Date | null;
  hour: string;
  minute: string;
};

type Props = {
  value: DateTimeValue;
  onChange: (val: DateTimeValue) => void;
};

export default function CustomDateTimePicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(new Date());

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const adjustedFirst = firstDay === 0 ? 6 : firstDay - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(adjustedFirst).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isPast = (day: number) => new Date(year, month, day) < today;
  const isSelected = (day: number) =>
    value.date &&
    value.date.getDate() === day &&
    value.date.getMonth() === month &&
    value.date.getFullYear() === year;
  const isToday = (day: number) =>
    today.getDate() === day &&
    today.getMonth() === month &&
    today.getFullYear() === year;

  const formatDisplay = () => {
    if (!value.date) return 'Choisir une date et heure';
    return `${value.date.getDate()} ${MONTHS[value.date.getMonth()]} ${value.date.getFullYear()} — ${value.hour}h${value.minute}`;
  };

  return (
    <div className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`input-navin text-left flex items-center gap-2 ${!value.date ? 'text-slate-400' : 'text-slate-800'}`}
      >
        <Calendar size={14} className="text-slate-400 flex-shrink-0" />
        <span className="text-sm">{formatDisplay()}</span>
      </button>

      {/* Picker panel */}
      {open && (
        <div className="absolute bottom-12 left-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-[340px]">

          {/* Month nav */}
          <div className="flex items-center justify-between mb-4">
            <button type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="w-8 h-8 rounded-lg hover:bg-navin-light flex items-center justify-center text-slate-500 hover:text-navin-primary transition-colors">
              <ChevronLeft size={16} />
            </button>
            <span className="font-semibold text-navin-dark text-sm">{MONTHS[month]} {year}</span>
            <button type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="w-8 h-8 rounded-lg hover:bg-navin-light flex items-center justify-center text-slate-500 hover:text-navin-primary transition-colors">
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-2">
            {DAYS.map((d) => (
              <div key={d} className="text-center text-xs font-semibold text-slate-400 py-1">{d}</div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 gap-y-1 mb-5">
            {cells.map((day, i) => {
              if (!day) return <div key={`e-${i}`} />;
              const past = isPast(day);
              const selected = isSelected(day);
              const todayCell = isToday(day);
              return (
                <button key={day} type="button" disabled={past}
                  onClick={() => onChange({ ...value, date: new Date(year, month, day) })}
                  className={`mx-auto w-8 h-8 flex items-center justify-center rounded-full text-xs font-medium transition-all
                    ${past ? 'text-slate-300 cursor-not-allowed' : 'cursor-pointer'}
                    ${selected ? 'bg-navin-primary text-white shadow-md scale-110' : ''}
                    ${todayCell && !selected ? 'border-2 border-navin-primary text-navin-primary font-bold' : ''}
                    ${!selected && !todayCell && !past ? 'text-slate-600 hover:bg-navin-light hover:text-navin-primary' : ''}
                  `}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Time picker */}
          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-500 mb-3 flex items-center gap-1 uppercase tracking-wider">
              <Clock size={12} /> Heure
            </p>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-xs text-slate-400 mb-1">Heure</p>
                <input type="text" maxLength={2} value={value.hour}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val === '' || parseInt(val) <= 23) onChange({ ...value, hour: val });
                  }}
                  onBlur={(e) => onChange({ ...value, hour: e.target.value.padStart(2, '0') })}
                  className="input-navin text-center text-sm font-semibold" placeholder="09" />
              </div>
              <span className="text-navin-dark font-bold text-xl mt-4">:</span>
              <div className="flex-1">
                <p className="text-xs text-slate-400 mb-1">Minutes</p>
                <input type="text" maxLength={2} value={value.minute}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val === '' || parseInt(val) <= 59) onChange({ ...value, minute: val });
                  }}
                  onBlur={(e) => onChange({ ...value, minute: e.target.value.padStart(2, '0') })}
                  className="input-navin text-center text-sm font-semibold" placeholder="00" />
              </div>
            </div>
          </div>

          {/* Confirm */}
          <button type="button" onClick={() => setOpen(false)}
            className="btn-navin w-full justify-center mt-4 text-sm py-2">
            Confirmer
          </button>
        </div>
      )}
    </div>
  );
}