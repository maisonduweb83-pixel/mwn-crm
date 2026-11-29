import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { rechercherAdresse, type AdresseSuggestion } from '../lib/adresse';
import { fieldClass } from './ui';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSelect: (s: AdresseSuggestion) => void;
}

export default function AdresseAutocomplete({ value, onChange, onSelect }: Props) {
  const [suggestions, setSuggestions] = useState<AdresseSuggestion[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (value.trim().length >= 3) {
        const res = await rechercherAdresse(value);
        setSuggestions(res);
        setOpen(res.length > 0);
      } else {
        setSuggestions([]);
        setOpen(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="12 rue des Lilas"
        className={fieldClass}
        autoComplete="street-address"
        aria-autocomplete="list"
      />
      {open && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-white/10 bg-[#141A26] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]">
          {suggestions.map((s, i) => (
            <li key={i} className="border-b border-white/[0.06] last:border-b-0">
              <button
                type="button"
                onClick={() => { onSelect(s); setOpen(false); setSuggestions([]); }}
                className="flex w-full items-start gap-2 px-4 py-3 text-left text-sm text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden />
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
