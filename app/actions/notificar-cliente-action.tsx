"use server";

import { prisma } from "@/lib/prisma";

export async function notificarCliente(notificar: boolean, clienteId: number) {
  return await prisma.cliente.update({
    where: {
      id: clienteId
    },
    data: {
      notificarCiclo: notificar
    }
  })
}

export async function atualizarCicloDeCliente(ciclo: number, clienteId: number, replicarParaVeiculos: boolean) {
  const firstUpdate = await prisma.cliente.update({ where: { id: clienteId }, data: { ciclo } })
  let lastUpdate = null
  if (replicarParaVeiculos) {
    lastUpdate = await prisma.veiculo.updateMany({ where: { clienteId }, data: { ciclo } })
  }
  return { firstUpdate, lastUpdate }
}