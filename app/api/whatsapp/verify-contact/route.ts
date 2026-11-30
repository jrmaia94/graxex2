
import { WApiService } from "@/app/actions/send-message-whatsapp";
import { NextRequest, NextResponse } from "next/server";


const wApiService = new WApiService();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const result = await wApiService.verifyNumber({ phone: body.phoneNumber });

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          message: "Falha ao verificar o contato.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Contato verificado com sucesso.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Erro ao verificar contato:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Erro interno.",
      },
      { status: 500 }
    );
  }
}
