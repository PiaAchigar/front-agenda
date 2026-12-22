import { COLOR_BELLA, ETIQUETA_BELLA, esReservaDeBella } from "../../lib/bella";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Appointment } from "../../api/types";
import { STATUS_BORDER_COLOR, type ProviderColor } from "../../lib/colors";
import { formatTime } from "../../lib/format";
import { debeDelTurno } from "../../lib/deuda-del-turno";
import { pesos } from "../../lib/vender";

type Props = {
  turno: Appointment;
  color: ProviderColor | undefined;
  carril: number;
  total: number;
  top: number;
  alto: number;
  onAbrir: (turno: Appointment) => void;
};

const ANCHO_FICHA = 208; // w-52
const ALTO_FICHA_ESTIMADO = 120;
const MARGEN = 4;

function minutosRestantes(expiraEn: string): number {
  return Math.floor((new Date(expiraEn).getTime() - Date.now()) / 60_000);
}

/**
 * Un turno en la semana: una pastilla fina del color de la prestadora, con el
 * nombre de la clienta nada más. El resto (horario, prestadora, servicio) está
 * en la ficha que aparece al pasar el mouse o tomar el foco.
 */
export function PastillaDeTurno({ turno, color, carril, total, top, alto, onAbrir }: Props) {
  const [verFicha, setVerFicha] = useState(false);
  // Con el dedo no hay hover: el primer toque "arma" la pastilla (muestra la
  // ficha) y recién el segundo abre el turno.
  const [armada, setArmada] = useState(false);
  const fueToque = useRef(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const fichaId = useId();
  const ficha = verFicha || armada;
  const fichaEl = useRef<HTMLDivElement>(null);
  const [posFicha, setPosFicha] = useState<{ top: number; left: number } | null>(null);

  // La ficha se dibuja fija sobre la pantalla (en un portal): dentro de la
  // grilla la cortaban el borde de la última columna y el pie del scroll.
  // Se ancla a la pastilla, pero se corre para que entre.
  useLayoutEffect(() => {
    if (!ficha) { setPosFicha(null); return; }
    function acomodar() {
      const r = contenedor.current?.getBoundingClientRect();
      if (!r) return;
      const alto = fichaEl.current?.offsetHeight || ALTO_FICHA_ESTIMADO;
      const left = Math.max(MARGEN, Math.min(r.left, window.innerWidth - ANCHO_FICHA - MARGEN));
      const abajo = r.bottom + MARGEN;
      const top = abajo + alto > window.innerHeight ? Math.max(MARGEN, r.top - MARGEN - alto) : abajo;
      setPosFicha({ top, left });
    }
    acomodar();
    window.addEventListener("scroll", acomodar, true);
    window.addEventListener("resize", acomodar);
    return () => {
      window.removeEventListener("scroll", acomodar, true);
      window.removeEventListener("resize", acomodar);
    };
  }, [ficha]);

  useEffect(() => {
    if (!armada) return;
    function alTocarAfuera(e: PointerEvent) {
      if (contenedor.current?.contains(e.target as Node)) return;
      setArmada(false);
      setVerFicha(false);
    }
    document.addEventListener("pointerdown", alTocarAfuera);
    return () => document.removeEventListener("pointerdown", alTocarAfuera);
  }, [armada]);

  function alHacerClic() {
    // Se lee y se gasta: un clic sin pointerdown propio (Enter o Espacio) no
    // puede heredar el "fue toque" de una interacción anterior.
    const esToque = fueToque.current;
    fueToque.current = false;
    if (esToque && !armada) {
      setArmada(true);
      setVerFicha(true);
      return;
    }
    onAbrir(turno);
  }

  const reservada = turno.status === "reserved";
  const deBella = esReservaDeBella(turno);
  const faltan = reservada && turno.reservationExpiresAt ? minutosRestantes(turno.reservationExpiresAt) : null;
  const debe = debeDelTurno(turno);
  const urgente = faltan !== null && faltan <= 10;
  const borde = STATUS_BORDER_COLOR[turno.status ?? "scheduled"] ?? STATUS_BORDER_COLOR.scheduled;

  return (
    <div
      ref={contenedor}
      className="absolute"
      style={{
        top,
        height: alto,
        left: `calc(${(carril / total) * 100}% + 2px)`,
        width: `calc(${100 / total}% - 4px)`,
        zIndex: ficha ? 40 : 10,
      }}
      onMouseEnter={() => setVerFicha(true)}
      onMouseLeave={() => setVerFicha(false)}
    >
      <button
        type="button"
        onPointerDown={(e) => { fueToque.current = e.pointerType === "touch"; }}
        onClick={alHacerClic}
        onFocus={() => setVerFicha(true)}
        onBlur={() => setVerFicha(false)}
        aria-describedby={ficha ? fichaId : undefined}
        className={[
          "h-full w-full overflow-hidden rounded px-1 text-left text-[10px] leading-tight shadow-sm",
          "transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary",
          deBella ? "border border-dashed border-[#a855f7]" : reservada ? "border border-dashed border-amber-400" : "",
        ].join(" ")}
        style={{
          backgroundColor: deBella ? COLOR_BELLA.fondo : reservada ? "#fffbeb" : (color?.bg ?? "#e5e7eb"),
          color: deBella ? COLOR_BELLA.texto : reservada ? "#92400e" : (color?.text ?? "#374151"),
          borderLeft: `3px solid ${borde}`,
        }}
      >
        <span className="flex items-center gap-0.5 truncate font-semibold">
          {reservada && <span className={urgente ? "text-red-500" : "text-amber-500"}>⏳</span>}
          {turno.createdByBella && <span aria-label="Bella IA" title={ETIQUETA_BELLA}>🤖</span>}
          <span className="truncate">{turno.customerName ?? "Cliente"}</span>
        </span>
      </button>

      {ficha && createPortal(
        <div
          ref={fichaEl}
          id={fichaId}
          role="tooltip"
          className="pointer-events-none fixed z-50 w-52 rounded-lg border border-surface-high bg-white p-2 text-xs text-ink shadow-lg"
          style={{ top: posFicha?.top ?? -9999, left: posFicha?.left ?? 0 }}
        >
          <p className="font-semibold">
            {formatTime(turno.appointmentStart)}–{formatTime(turno.appointmentEnd)}
          </p>
          <p>{turno.providerName}</p>
          <p>{turno.customerName ?? "Cliente"}</p>
          <p className="text-ink-soft">{turno.serviceName}</p>
          {turno.createdByBella && <p className="text-[#6b21a8]">{ETIQUETA_BELLA}</p>}
          {debe !== null && <p className="font-semibold text-red-600">Debe {pesos(debe)}</p>}
          {reservada && faltan !== null && (
            <p className={urgente ? "text-red-600" : "text-amber-700"}>Reserva: expira en {faltan} min</p>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
