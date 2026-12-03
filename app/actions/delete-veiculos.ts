"use server";

import { prisma } from "@/lib/prisma";
import { UserFull } from "./get-users";
import { revalidatePath } from "next/cache";

export const deleteVeiculoById = (id: number, user: UserFull) => {
  if (user.perfil && user.accessLevel.delete) {
    console.log(id);
    try {
      const veiculoDeleted = prisma.veiculo.delete({
        where: {
          id: id,
        },
      });
      revalidatePath("/")
      return veiculoDeleted;
    } catch (error) {
      throw error;
    }
  } else {
    throw Error("Usuário não autorizado!");
  }
};
