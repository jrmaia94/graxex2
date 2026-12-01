
import { WApiService } from "@/app/actions/send-message-whatsapp";
import { NextRequest, NextResponse } from "next/server";


const wApiService = new WApiService();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const result = await wApiService.sendContact({
      phone: body.phone,
      contactName: body.contactName,
      contactPhone: body.contactPhone,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Falha ao enviar contato.",
          error: result.error,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Contato enviado com sucesso.",
        data: result.data,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Erro no envio WhatsApp:", error);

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
