import { mkdir, readdir, stat } from "node:fs/promises";
import { join, basename, resolve } from "node:path";

const PORT = Number(process.env.PORT || 3000);
const ROOT = import.meta.dir;
const UPLOAD_DIR = join(ROOT, "uploads");
const MAX_SIZE = 25 * 1024 * 1024;

await mkdir(UPLOAD_DIR, { recursive: true });

Bun.serve({
    port: PORT,

    async fetch(req) {
        const url = new URL(req.url);

        // Upload file ke folder uploads
        if (url.pathname === "/api/upload" && req.method === "POST") {
            try {
                const form = await req.formData();
                const file = form.get("file");

                if (!(file instanceof File)) {
                    return Response.json(
                        { error: "Pilih file terlebih dahulu." },
                        { status: 400 }
                    );
                }

                if (file.size > MAX_SIZE) {
                    return Response.json(
                        { error: "Ukuran file maksimal 25 MB." },
                        { status: 413 }
                    );
                }

                const safeName = basename(file.name)
                    .replace(/[^a-zA-Z0-9._-]/g, "_");

                const filename = `${Date.now()}-${safeName}`;
                await Bun.write(join(UPLOAD_DIR, filename), file);

                return Response.json({
                    message: "File berhasil disimpan.",
                    filename
                });
            } catch {
                return Response.json(
                    { error: "Upload gagal." },
                    { status: 500 }
                );
            }
        }

        // Daftar file yang tersimpan
        if (url.pathname === "/api/files" && req.method === "GET") {
            try {
                const names = await readdir(UPLOAD_DIR);

                const files = await Promise.all(
                    names.map(async (filename) => ({
                        filename,
                        size: (await stat(join(UPLOAD_DIR, filename))).size,
                        download: `/api/download/${encodeURIComponent(filename)}`
                    }))
                );

                return Response.json(files);
            } catch {
                return Response.json(
                    { error: "Gagal membaca daftar file." },
                    { status: 500 }
                );
            }
        }

        // Unduh file
        if (
            url.pathname.startsWith("/api/download/") &&
            req.method === "GET"
        ) {
            const requestedName = decodeURIComponent(
                url.pathname.slice("/api/download/".length)
            );
            const filename = basename(requestedName);
            const filePath = join(UPLOAD_DIR, filename);
            const file = Bun.file(filePath);

            if (!(await file.exists())) {
                return new Response("File tidak ditemukan.", { status: 404 });
            }

            return new Response(file, {
                headers: {
                    "Content-Disposition": `attachment; filename="${filename}"`,
                    "Content-Type": "application/octet-stream"
                }
            });
        }

        // Tampilkan halaman website dan file statis
        const requestedPath = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
        const filePath = resolve(ROOT, requestedPath);

        if (!filePath.startsWith(ROOT + "/")) {
            return new Response("Forbidden", { status: 403 });
        }

        const file = Bun.file(filePath);

        if (await file.exists()) {
            return new Response(file);
        }

        return new Response("Not Found", { status: 404 });
    }
});

console.log(`Server berjalan di port ${PORT}`);