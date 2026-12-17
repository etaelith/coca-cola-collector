import Add from "../../aportar/page";
import { query } from "@/lib/db";
import { notFound } from "next/navigation";
import { z } from "zod";
export default async function Edit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [item] = await query(
    "select * from catalog_items where id=$1 and merged is null and (staff() or owner=me() and status in ('Borrador','Pendiente de revisión','Identificación parcial'))",
    [id],
  );
  if (!item) notFound();
  return <Add item={item} />;
}
