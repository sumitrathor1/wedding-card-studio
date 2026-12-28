import { serveUploadedFile } from "@/lib/uploads/serveUpload";

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  return serveUploadedFile(filename);
}
