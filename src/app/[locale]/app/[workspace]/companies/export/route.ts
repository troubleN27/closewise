import { companiesCsv } from "@/server/exports";

export async function GET(request: Request, ctx: RouteContext<"/[locale]/app/[workspace]/companies/export">) {
  return companiesCsv(request, await ctx.params);
}
