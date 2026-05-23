'use client';

import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { MONTHS, DAYS } from '@/lib/constants';

type Props = {
  value: Date | null;
  onChange: (date: Date | null) => void;
  disablePast?: boolean;
  disableFuture?: boolean;
  showTime?: boolean; // ✅ nouveau
};

export default function CustomDatePicker({ value, onChange, disablePast = true, disableFuture = false, showTime = false }: Props) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(value ?? new Date());
  const [mode, setMode] = useState<'days' | 'months' | 'years'>('days');
  const [hours, setHours] = useState(value ? value.getHours() : 9);
  const [minutes, setMinutes] = useState(value ? value.getMinutes() : 0);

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

  const isDisabled = (day: number) => {
    const d = new Date(year, month, day);
    if (disablePast && d < today) return true;
    if (disableFuture && d > today) return true;
    return false;
  };

  const isSelected = (day: number) =>
    value &&
    value.getDate() === day &&
    value.getMonth() === month &&
    value.getFullYear() === year;

  const isToday = (day: number) =>
    today.getDate() === day &&
    today.getMonth() === month &&
    today.getFullYear() === year;

  const formatDisplay = () => {
    if (!value) return 'Choisir une date';
    const dateStr = `${value.getDate()} ${MONTHS[value.getMonth()]} ${value.getFullYear()}`;
    if (showTime) return `${dateStr} à ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    return dateStr;
  };

  const handleDaySelect = (day: number) => {
    const selected = new Date(year, month, day, hours, minutes, 0);
    onChange(selected);
    if (!showTime) setOpen(false);
  };

  const handleTimeChange = (h: number, m: number) => {
    setHours(h);
    setMinutes(m);
    if (value) {
      const updated = new Date(value);
      updated.setHours(h, m, 0);
      onChange(updated);
    }
  };

  const currentYear = today.getFullYear();
  const years = Array.from({ length: 111 }, (_, i) => currentYear - 100 + i);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => { setOpen(!open); setMode('days'); }}
        className={`input-navin text-left flex items-center gap-2 ${!value ? 'text-slate-400' : 'text-slate-800'}`}
      >
        <Calendar size={14} className="text-slate-400 flex-shrink-0" />
        <span className="text-sm">{formatDisplay()}</span>
      </button>

      {open && (
        <div className="absolute bottom-12 left-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 w-[320px]">

          {mode === 'days' && (
            <>
              <div className="flex items-center justify-between mb-4">
                <button type="button"
                  onClick={() => setViewDate(new Date(year, month - 1, 1))}
                  className="w-8 h-8 rounded-lg hover:bg-navin-light flex items-center justify-center text-slate-500 hover:text-navin-primary transition-colors">
                  <ChevronLeft size={16} />
                </button>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setMode('months')}
                    className="font-semibold text-navin-dark text-sm px-2 py-1 rounded-lg hover:bg-navin-light hover:text-navin-primary transition-colors">
                    {MONTHS[month]}
                  </button>
                  <button type="button" onClick={() => setMode('years')}
                    className="font-semibold text-navin-dark text-sm px-2 py-1 rounded-lg hover:bg-navin-light hover:text-navin-primary transition-colors">
                    {year}
                  </button>
                </div>
                <button type="button"
                  onClick={() => setViewDate(new Date(year, month + 1, 1))}
                  className="w-8 h-8 rounded-lg hover:bg-navin-light flex items-center justify-center text-slate-500 hover:text-navin-primary transition-colors">
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="grid grid-cols-7 mb-2">
                {DAYS.map((d) => (
                  <div key={d} className="text-center text-xs font-semibold text-slate-400 py-1">{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-1">
                {cells.map((day, i) => {
                  if (!day) return <div key={`e-${i}`} />;
                  const disabled = isDisabled(day);
                  const selected = isSelected(day);
                  const todayCell = isToday(day);
                  return (
                    <button key={day} type="button" disabled={disabled}
                      onClick={() => handleDaySelect(day)}
                      className={`mx-auto w-8 h-8 flex items-center justify-center rounded-full text-xs font-medium transition-all
                        ${disabled ? 'text-slate-300 cursor-not-allowed' : 'cursor-pointer'}
                        ${selected ? 'bg-navin-primary text-white shadow-md scale-110' : ''}
                        ${todayCell && !selected ? 'border-2 border-navin-primary text-navin-primary font-bold' : ''}
                        ${!selected && !todayCell && !disabled ? 'text-slate-600 hover:bg-navin-light hover:text-navin-primary' : ''}
                      `}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              {/* ✅ Sélecteur heure */}
              {showTime && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock size={14} className="text-navin-primary" />
                    <span className="text-xs font-semibold text-slate-600">Heure de la consultation</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <label className="text-xs text-slate-400 mb-1 block">Heure</label>
                      <select
                        value={hours}
                        onChange={(e) => handleTimeChange(parseInt(e.target.value), minutes)}
                        className="input-navin text-sm py-1.5"
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                        ))}
                      </select>
                    </div>
                    <span className="text-slate-400 font-bold mt-4">:</span>
                    <div className="flex-1">
                      <label className="text-xs text-slate-400 mb-1 block">Minutes</label>
                      <select
                        value={minutes}
                        onChange={(e) => handleTimeChange(hours, parseInt(e.target.value))}
                        className="input-navin text-sm py-1.5"
                      >
                        {[0, 15, 30, 45].map((m) => (
                          <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="btn-navin text-xs px-3 py-1.5 mt-4"
                    >
                      OK
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'months' && (
            <>
              <div className="flex items-center justify-between mb-4">
                <button type="button" onClick={() => setMode('days')}
                  className="text-sm font-semibold text-navin-primary hover:underline">← Retour</button>
                <span className="font-semibold text-navin-dark text-sm">{year}</span>
                <div className="w-16" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {MONTHS.map((m, i) => (
                  <button key={m} type="button"
                    onClick={() => { setViewDate(new Date(year, i, 1)); setMode('days'); }}
                    className={`py-2 rounded-xl text-xs font-medium transition-colors
                      ${i === month ? 'bg-navin-primary text-white' : 'hover:bg-navin-light text-slate-600 hover:text-navin-primary'}`}>
                    {m}
                  </button>
                ))}
              </div>
            </>
          )}

          {mode === 'years' && (
            <>
              <div className="flex items-center justify-between mb-4">
                <button type="button" onClick={() => setMode('days')}
                  className="text-sm font-semibold text-navin-primary hover:underline">← Retour</button>
                <span className="font-semibold text-navin-dark text-sm">Choisir une année</span>
                <div className="w-16" />
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                {years.map((y) => (
                  <button key={y} type="button"
                    onClick={() => { setViewDate(new Date(y, month, 1)); setMode('months'); }}
                    className={`py-2 rounded-xl text-xs font-medium transition-colors
                      ${y === year ? 'bg-navin-primary text-white' : 'hover:bg-navin-light text-slate-600 hover:text-navin-primary'}`}>
                    {y}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}