import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';

interface PinGateProps {
  expectedPin: string;
  onUnlock: () => void;
}

export function PinGate({ expectedPin, onUnlock }: PinGateProps) {
  const [entry, setEntry] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (entry.length >= 4) return;
    setError(false);
    const next = entry + digit;
    setEntry(next);

    if (next.length === 4) {
      if (next === expectedPin) {
        setTimeout(() => {
          onUnlock();
          setEntry('');
        }, 120);
      } else {
        setError(true);
        setTimeout(() => {
          setEntry('');
        }, 420);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setEntry((prev) => prev.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="animate-gentle-in max-w-sm mx-auto px-4 pt-10 pb-28">
      <div className="rounded-2xl bg-white border border-stone-200/80 p-7 text-center">
        <div className="w-12 h-12 rounded-full bg-[#F3F1EC] text-stone-700 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-stone-900 mt-4">
          Acceso de administración
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Introduce el PIN de 4 dígitos para gestionar productos y ajustes.
        </p>

        <div
          className={`mt-6 flex items-center justify-center gap-3 ${
            error ? 'animate-soft-shake' : ''
          }`}
          aria-label={`PIN introducido: ${entry.length} de 4 dígitos`}
        >
          {[0, 1, 2, 3].map((slot) => {
            const filled = slot < entry.length;
            return (
              <div
                key={slot}
                className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-colors ${
                  error
                    ? 'border-red-400 bg-red-50'
                    : filled
                    ? 'border-[#1B5E42] bg-[#EBF2EE]'
                    : 'border-stone-200 bg-[#FAF9F6]'
                }`}
              >
                {filled && (
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      error ? 'bg-red-600' : 'bg-[#1B5E42]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {error ? (
          <p className="mt-3 text-xs font-medium text-red-600">
            PIN incorrecto. Inténtalo de nuevo.
          </p>
        ) : expectedPin === '1234' ? (
          <p className="mt-3 text-xs text-stone-500">
            PIN inicial de prueba: <span className="font-mono font-medium text-stone-700">1234</span>
          </p>
        ) : (
          <p className="mt-3 text-xs text-stone-400">Puedes cambiarlo en Ajustes</p>
        )}

        <div className="mt-6 grid grid-cols-3 gap-2.5">
          {digits.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-14 rounded-xl bg-[#FAF9F6] border border-stone-200/80 text-xl font-semibold text-stone-900 tabular-nums hover:bg-[#F3F1EC] active:scale-[0.97] transition-all cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <div aria-hidden="true" />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-xl bg-[#FAF9F6] border border-stone-200/80 text-xl font-semibold text-stone-900 tabular-nums hover:bg-[#F3F1EC] active:scale-[0.97] transition-all cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="h-14 rounded-xl bg-[#FAF9F6] border border-stone-200/80 text-stone-600 hover:bg-[#F3F1EC] active:scale-[0.97] transition-all flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
