import { query } from "@/lib/db";
import { file } from "@/lib/media";
import { z } from "zod";
export async function GET(
  r: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const p = new URL(r.url).searchParams,
    original = p.has("original");
  if (
    !z.uuid().safeParse(id).success ||
    !(
      await query(
        "select id from item_images where id=$1 and (not $2 or owner=me())",
        [id, original],
      )
    ).length
  )
    return new Response(null, { status: 404 });
  return new Response(
    new Uint8Array(
      await file(
        id + "-" + (original ? "original" : p.has("thumb") ? "thumb" : "full"),
      ),
    ),
    {
      headers: {
        "Content-Type": original ? "application/octet-stream" : "image/webp",
        "Cache-Control": "private, no-store",
        ...(original ? { "Content-Disposition": "attachment" } : {}),
      },
    },
  );
}
