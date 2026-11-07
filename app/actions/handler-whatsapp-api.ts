/* "use server"

import { WApiService } from "./send-message-whatsapp";

const wpp = new WApiService()

export async function sendText({ phone, message }: { phone: string; message: string }) {
  return await wpp.sendText({ phone, message })
} */