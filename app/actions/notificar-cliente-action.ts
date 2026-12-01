"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function notificarCliente(notificar: boolean, clienteId: number) {
  const result = await prisma.cliente.update({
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
  revalidatePath("/")
  return result
}

export async function notificarVeiculo(notificar: boolean, veiculoId: number) {
  const result = await prisma.veiculo.update({
    where: {
      id: veiculoId
    },
    data: {
      notificarCiclo: notificar
    }
  })
  revalidatePath("/")
  return result
}

export async function atualizarCicloDeCliente(ciclo: number, clienteId: number, replicarParaVeiculos: boolean) {
  const firstUpdate = await prisma.cliente.update({ where: { id: clienteId }, data: { ciclo } })
  let lastUpdate = null
  if (replicarParaVeiculos) {
    lastUpdate = await prisma.veiculo.updateMany({ where: { clienteId }, data: { ciclo } })
  }
  revalidatePath("/")
  return { firstUpdate, lastUpdate }
}