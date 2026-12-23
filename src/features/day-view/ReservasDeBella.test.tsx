import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Appointment } from "../../api/types";
import { CalendarGrid } from "./CalendarGrid";
import { ReservaDeBella } from "./ReservaDeBella";
import { PastillaDeTurno } from "../week-view/PastillaDeTurno";
import { ReferenciasAgenda } from "../referencias/ReferenciasAgenda";
import { PuntoDeLaPrestadora } from "../month-view/PuntoDeLaPrestadora";

const pedirVerConversacion = vi.hoisted(() => vi.fn());
vi.mock("../../lib/embed", async (orig) => ({ ...(await orig<object>()), pedirVerConversacion }));

const turno = (extra: Partial<Appointment> = {}) =>
  ({
    id: "t1", appointmentStart: "2026-10-16T13:00:00Z", appointmentEnd: "2026-10-16T14:00:00Z",
    durationMinutes: 60, status: "reserved", reservationExpiresAt: "2026-10-17T16:20:00Z",
    customerName: "Ana", serviceName: "Peeling", providerId: "prov1", providerName: "Tamara",
    customerPurchaseServiceId: null, createdByBella: true, conversationId: "C1", customerCreatedByBella: false,
    ...extra,
  }) as Appointment;

/** Las reservas vencidas no se dibujan: en la grilla se usa una que vence lejos. */
function grilla(extra: Partial<Appointment>) {
  const a = turno({ reservationExpiresAt: "2099-01-01T00:00:00Z", ...extra });
  render(
    <CalendarGrid
      date="2026-10-16"
      providers={[{ id: "prov1", name: "Tamara" }]}
      openHours={[{ dayOfWeek: 5, openingTime: "08:00", closingTime: "20:00", isOpen: true }]}
      appointments={[a]}
      onSlotClick={vi.fn()}
      onAppointmentClick={vi.fn()}
    />,
  );
  return screen.getByRole("button", { name: /Ana/ });
}

describe("reservas de Bella", () => {
  it("en el día: borde #a855f7 y la etiqueta 🤖 Bella IA", () => {
    const tarjeta = grilla({});
    expect(tarjeta).toHaveStyle({ backgroundColor: "#faf5ff" });
    expect(tarjeta.className).toContain("border-[#a855f7]");
    expect(screen.getByText("🤖 Bella IA")).toBeInTheDocument();
  });

  it("confirmada conserva la etiqueta y pierde el borde lila", () => {
    const tarjeta = grilla({ status: "scheduled" });
    expect(tarjeta.className).not.toContain("border-[#a855f7]");
    expect(screen.getByText("🤖 Bella IA")).toBeInTheDocument();
  });

  it("una reserva común sigue en ámbar y sin etiqueta", () => {
    const tarjeta = grilla({ createdByBella: false });
    expect(tarjeta.className).toContain("border-amber-400");
    expect(screen.queryByText("🤖 Bella IA")).toBeNull();
  });

  it("en la semana: la pastilla también es lila y dice Bella", () => {
    render(
      <PastillaDeTurno turno={turno()} color={{ bg: "#dbeafe", text: "#1d4ed8" }} carril={0} total={1} top={0} alto={60} onAbrir={vi.fn()} />,
    );
    const b = screen.getByRole("button");
    expect(b.className).toContain("border-[#a855f7]");
    expect(b).toHaveTextContent("🤖");
  });

  it("el detalle dice quién reservó y cuándo vence, y 'Ver conversación' abre la charla", () => {
    const { container } = render(<ReservaDeBella turno={turno()} />);
    expect(container).toHaveTextContent("Reservó Bella IA por WhatsApp · vence el sábado 17/10 a las 13:20");
    fireEvent.click(screen.getByRole("button", { name: "Ver conversación" }));
    expect(pedirVerConversacion).toHaveBeenCalledWith("C1");
    expect(screen.queryByText(/Ficha nueva creada por Bella/)).toBeNull();
  });

  it("el aviso de ficha nueva sólo si Bella la creó", () => {
    render(<ReservaDeBella turno={turno({ customerCreatedByBella: true })} />);
    expect(screen.getByText("⚠️ Ficha nueva creada por Bella: revisá que no esté repetida.")).toBeInTheDocument();
  });

  it("un turno que no es de Bella no muestra nada", () => {
    const { container } = render(<ReservaDeBella turno={turno({ createdByBella: false })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("en el mes: el punto es violeta si todos los turnos del día son reservas de Bella", () => {
    const color = { bg: "#fde68a", text: "#92400e" } as never;
    const punto = (turnos: Appointment[]) => {
      const { unmount } = render(<PuntoDeLaPrestadora dia="2027-01-04" providerId="p1" providerName="Tamara" color={color} turnos={turnos} />);
      const fondo = screen.getByTestId("punto-2027-01-04-p1").style.backgroundColor;
      unmount();
      return fondo;
    };
    expect(punto([turno()])).toBe("#a855f7");
    expect(punto([turno(), turno({ id: "t2", createdByBella: false })])).toBe("#fde68a");
    expect(punto([turno({ status: "scheduled" })])).toBe("#fde68a");
  });

  it("la leyenda tiene la referencia de Bella", () => {
    render(<ReferenciasAgenda />);
    fireEvent.click(screen.getByRole("button", { name: "Referencias de colores" }));
    expect(screen.getByText("Reserva de Bella IA")).toBeInTheDocument();
  });
});
