import { deliverPhoto } from "@/features/images/server/photo-delivery";

type Context = { params: Promise<{ version: string; token: string; variant: string }> };

export async function GET(request: Request, { params }: Context) {
  return deliverPhoto(request, await params);
}

export const HEAD = GET;
