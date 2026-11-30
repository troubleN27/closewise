import { dealsCsv } from "@/server/exports";

export async function GET(request: Request, ctx: RouteContext<"/[locale]/app/[workspace]/deals/export">) {
  return dealsCsv(request, await ctx.params);
}
