import { contactsCsv } from "@/server/exports";

export async function GET(request: Request, ctx: RouteContext<"/[locale]/app/[workspace]/contacts/export">) {
  return contactsCsv(request, await ctx.params);
}
