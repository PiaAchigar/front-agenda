import type { Appointment } from "../../api/types";
import { vencimientoDeBella } from "../../lib/bella";
import { pedirVerConversacion } from "../../lib/embed";

/** En el detalle del turno: quién lo reservó, cuándo vence y el acceso a la charla. */
export function ReservaDeBella({ turno }: { turno: Appointment }) {
  if (!turno.createdByBella) return null;
  return (
    <div className="space-y-1 rounded-lg border border-[#a855f7] bg-[#faf5ff] px-3 py-2 text-sm text-[#6b21a8]">
      <p>
        Reservó <strong>Bella IA</strong> por WhatsApp
        {turno.status === "reserved" && turno.reservationExpiresAt
          ? ` · vence el ${vencimientoDeBella(turno.reservationExpiresAt)}`
          : ""}
      </p>
      {turno.conversationId && (
        <button
          type="button"
          className="font-semibold underline underline-offset-2 hover:text-[#581c87]"
          onClick={() => pedirVerConversacion(turno.conversationId!)}
        >
          Ver conversación
        </button>
      )}
      {turno.customerCreatedByBella && <p>⚠️ Ficha nueva creada por Bella: revisá que no esté repetida.</p>}
    </div>
  );
}
