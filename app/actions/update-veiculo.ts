"use server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { CreateVeiculo } from "./post-veiculo";
import { User } from "@prisma/client";
import { UserFull } from "./get-users";
import { revalidatePath } from "next/cache";

export interface UpdateVeiculo extends CreateVeiculo {
  id: number;
}

const dataSchema = z.object({
  clienteId: z.number(),
  modelo: z.string().min(2),
  fabricante: z.string().min(2).nullable(),
  placa: z.string().regex(/\D{3}\-\d\w\d{2}/gm),
  cor: z.string().nullable(),
  frota: z.string().nullable(),
  observacao: z.string().nullable(),
  numEixos: z.number(),
  nomeMotorista: z.string().optional(),
  phoneMotorista: z.string().optional(),
  ciclo: z.number(),
});

export const updateVeiculo = async (veiculo: UpdateVeiculo, user: UserFull) => {
  if (user.perfil && user.accessLevel.update) {
    const { id, ...data } = veiculo;
    if (dataSchema.safeParse(veiculo).success) {
      try {
        const updatedVeiculo = await prisma.veiculo.update({
          where: {
            id: veiculo.id,
          },
          data: data,
          include: {
            cliente: true,
          },
        });
        revalidatePath("/")
        revalidatePath("/contatar-clientes")
        return updatedVeiculo;
      } catch (error) {
        throw error;
      }
    } else {
      throw Error("Problem with the validation of schema!");
    }
  } else {
    throw Error("Usuário não autorizado!");
  }
};
