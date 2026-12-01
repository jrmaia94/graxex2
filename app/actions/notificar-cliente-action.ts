"use server";

import { prisma } from "@/lib/prisma";

export async function notificarCliente(notificar: boolean, clienteId: number) {
  return await prisma.cliente.update({
    where: {
      id: clienteId
    },
    data: {
      notificarCiclo: notificar,
      veiculos: {
        updateMany: {
          where: {
            notificarCiclo: { not: notificar }
          },
          data: {
            notificarCiclo: notificar
          }
        }
      }
    }
  })
}

export async function notificarVeiculo(notificar: boolean, veiculoId: number) {
  return await prisma.veiculo.update({
    where: {
      id: veiculoId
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