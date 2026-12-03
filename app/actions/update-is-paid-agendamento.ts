"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export const updateIsPaidAgendamento = async (id: number, isPaid: boolean) => {
  const result = await prisma.agendamento.update({
    where: { id },
    data: {
      paid: isPaid,
    },
  });

  revalidatePath("/")
  return result
};
