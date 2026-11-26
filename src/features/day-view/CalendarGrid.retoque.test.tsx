import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarGrid } from "./CalendarGrid";
import type { Appointment } from "../../api/types";

const turno = (extra: Partial<Appointment>) =>
  ({
    id: "t1", appointmentStart: "2026-10-16T13:00:00Z", appointmentEnd: "2026-10-16T13:30:00Z",
    durationMinutes: 30, status: "scheduled", customerName: "Ana", serviceName: "Botox",
    providerId: "prov1", customerPurchaseServiceId: null, ...extra,
  }) as Appointment;

function montar(a: Appointment) {
  render(
    <CalendarGrid
      date="2026-10-16"
      providers={[{ id: "prov1", name: "Gabi" }]}
      openHours={[{ dayOfWeek: 5, openingTime: "08:00", closingTime: "20:00", isOpen: true }]}
      appointments={[a]}
      onSlotClick={vi.fn()}
      onAppointmentClick={vi.fn()}
    />,
  );
}

describe("CalendarGrid — rótulo Retoque", () => {
  it("el turno que es el retoque de un pack lo dice en la tarjeta", () => {
    montar(turno({ esRetoque: true }));
    expect(screen.getByText("Retoque")).toBeInTheDocument();
  });
  it("un turno común no", () => {
    montar(turno({ esRetoque: false }));
    expect(screen.queryByText("Retoque")).not.toBeInTheDocument();
  });
});
