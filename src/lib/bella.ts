import type { Appointment } from "../api/types";

/** Reservas de Bella IA (spec 2026-12-21): borde lila y etiqueta. El fondo de
 *  las profesionales ya usa un violeta más oscuro, así que lo que marca a Bella
 *  es el borde y la etiqueta. */
export const COLOR_BELLA = { borde: "#a855f7", fondo: "#faf5ff", texto: "#6b21a8" } as const;
export const ETIQUETA_BELLA = "🤖 Bella IA";

/** La reserva sin confirmar que dejó Bella: va en lila. Confirmada vuelve al color común. */
export const esReservaDeBella = (t: Pick<Appointment, "status" | "createdByBella">) =>
  t.status === "reserved" && t.createdByBella === true;

const TZ = "America/Argentina/Buenos_Aires";

/** "sábado 17/10 a las 13:20" */
export function vencimientoDeBella(iso: string): string {
  const d = new Date(iso);
  const dia = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, weekday: "long" }).format(d);
  const fecha = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, day: "numeric", month: "numeric" }).format(d);
  const hora = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return `${dia} ${fecha} a las ${hora}`;
}
