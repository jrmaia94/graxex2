-- CreateTable
CREATE TABLE "NotifiedClientes" (
    "id" SERIAL NOT NULL,
    "clientId" INTEGER NOT NULL,
    "veiculoId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotifiedClientes_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "NotifiedClientes" ADD CONSTRAINT "NotifiedClientes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotifiedClientes" ADD CONSTRAINT "NotifiedClientes_veiculoId_fkey" FOREIGN KEY ("veiculoId") REFERENCES "Veiculo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
