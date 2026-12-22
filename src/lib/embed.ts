import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setAuthToken } from "./auth-token";

/**
 * Modo embebido: la agenda corre dentro de un <iframe> del dashboard.
 * Se activa con `?embed=1` en la URL (el host carga `/dia?embed=1`).
 */
export const isEmbedded =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("embed") === "1";

/** Origen del dashboard (host). Se valida en cada mensaje recibido. */
export const DASHBOARD_ORIGIN = import.meta.env.VITE_DASHBOARD_ORIGIN as
  | string
  | undefined;

const READY_MSG = "piubella:agenda:ready";
const TOKEN_MSG = "piubella:agenda:token";
const CHECKOUT_MSG = "piubella:agenda:checkout";
const CONVERSACION_MSG = "piubella:agenda:conversacion";

/**
 * El prefill de "A agendar" que pide la ficha del CRM (`pedirAgendar`, en su
 * propio `embed.ts`): la clienta y, según la línea, el servicio o la sesión
 * de depilación concreta (`purchaseServiceId`) de la que tiene que salir el
 * turno — mismos nombres que manda el CRM, para que los dos lados se
 * entiendan sin traducir nada en el medio.
 */
export type AgendarPrefill =
  | { customerId: string; serviceId: string }
  | { customerId: string; purchaseServiceId: string };

/**
 * Lee el prefill de "A agendar" de la URL de este iframe.
 *
 * El CRM corre en OTRO iframe: no tiene forma de mandarle esto directo a
 * este. Se lo pide al dashboard por `postMessage` (`pedirAgendar`), y es el
 * dashboard (`AgendaFrame.tsx` + `agendar-handoff.ts`, en `front-dashboard`)
 * el que arma la URL de este iframe con esos mismos nombres —`customerId` y
 * `serviceId` o `purchaseServiceId`— cuando hay un pedido pendiente. `
 * DayViewPage` la lee de acá al montar y abre el turno nuevo ya cargado.
 */
export function prefillDesdeUrl(): AgendarPrefill | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const customerId = params.get("customerId");
  if (!customerId) return null;
  const purchaseServiceId = params.get("purchaseServiceId");
  if (purchaseServiceId) return { customerId, purchaseServiceId };
  const serviceId = params.get("serviceId");
  if (serviceId) return { customerId, serviceId };
  return null;
}

/**
 * Le pide al dashboard (host) que abra la Facturación con el cliente y el
 * turno ya cargados, para cobrar los servicios que la profesional le hizo.
 * Solo tiene efecto embebido: standalone no hay host que lo escuche.
 */
export function requestCheckoutHandoff(appointmentId: string, customerId: string): void {
  if (!isEmbedded) return;
  window.parent.postMessage(
    { type: CHECKOUT_MSG, appointmentId, customerId },
    DASHBOARD_ORIGIN ?? "*",
  );
}

/**
 * "Ver conversación" de una reserva de Bella: le pide al dashboard que abra el
 * Inbox del CRM en esa charla. Fuera del dashboard abre el CRM del dashboard
 * en otra pestaña.
 */
export function pedirVerConversacion(conversationId: string): void {
  if (isEmbedded) {
    window.parent.postMessage({ type: CONVERSACION_MSG, conversationId }, DASHBOARD_ORIGIN ?? "*");
    return;
  }
  if (DASHBOARD_ORIGIN) {
    window.open(`${DASHBOARD_ORIGIN}/crm?conversacion=${encodeURIComponent(conversationId)}`, "_blank", "noopener");
  }
}

/**
 * Handshake de token con el host:
 *  1. al montar, avisa al padre `{ type: "piubella:agenda:ready" }`.
 *  2. el host responde `{ type: "piubella:agenda:token", accessToken }`
 *     (al inicio y en cada refresh ~1h).
 *  3. guarda el token e invalida las queries para que refetcheen con auth.
 *
 * Devuelve `true` una vez recibido el primer token.
 */
export function useEmbedToken(): boolean {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (DASHBOARD_ORIGIN && e.origin !== DASHBOARD_ORIGIN) return;
      const data = e.data as { type?: string; accessToken?: unknown } | null;
      if (data?.type === TOKEN_MSG && typeof data.accessToken === "string") {
        setAuthToken(data.accessToken);
        setReady(true);
        // refetch con el token (al primer token y en cada refresh)
        void qc.invalidateQueries();
      }
    }

    window.addEventListener("message", onMessage);
    // avisar al host que estamos listos para recibir el token
    window.parent.postMessage({ type: READY_MSG }, DASHBOARD_ORIGIN ?? "*");

    if (import.meta.env.DEV && !DASHBOARD_ORIGIN) {
      console.warn(
        "[embed] VITE_DASHBOARD_ORIGIN no está seteado: no se valida el origen del host.",
      );
    }

    return () => window.removeEventListener("message", onMessage);
  }, [qc]);

  return ready;
}
