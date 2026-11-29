import { redirect } from "next/navigation";

export default async function WorkspaceIndexPage({ params }: PageProps<"/[locale]/app/[workspace]">) {
  const { locale, workspace } = await params;
  redirect(`/${locale}/app/${workspace}/dashboard`);
}
