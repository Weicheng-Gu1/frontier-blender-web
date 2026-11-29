"""Serve the same static Astro build used by GitHub Pages at the IP preview."""
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

BUILD = Path(__file__).resolve().parent / "dist"
BASE = "/frontier-blender-web"


class SiteHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        request = urlsplit(self.path)
        path = request.path
        if path.startswith("/task/") and len(path.strip("/").split("/")) == 2:
            target = BASE + path.rstrip("/") + "/"
            self.send_response(302)
            self.send_header("Location", urlunsplit(("", "", target, request.query, "")))
            self.end_headers()
            return None
        if path == BASE or path.startswith(BASE + "/"):
            path = path[len(BASE):] or "/"
        path = {"/tasks": "/task/", "/tasks/": "/task/", "/task-atlas.html": "/task/",
                "/blog": "/", "/blog/": "/"}.get(path, path)
        self.path = urlunsplit(("", "", path, request.query, ""))
        if path.lower().endswith(".mp4") and self.headers.get("Range"):
            return self.send_video_range()
        return super().send_head()

    def send_video_range(self):
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers["Range"].strip())
        if not match or not any(match.groups()):
            return super().send_head()
        try:
            source = open(self.translate_path(self.path), "rb")
        except OSError:
            return super().send_head()
        stat = os.fstat(source.fileno())
        modified = self.date_time_string(stat.st_mtime)
        if self.headers.get("If-Range", modified) != modified:
            source.close()
            return super().send_head()
        size = stat.st_size
        first, last = match.groups()
        if len(first) > 20 or len(last) > 20:
            source.close()
            return super().send_head()
        start = int(first) if first else max(0, size - int(last))
        end = min(size - 1, int(last)) if first and last else size - 1
        if start > end:
            source.close()
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        source.seek(start)
        self.range_length = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(self.range_length))
        self.send_header("Last-Modified", modified)
        self.end_headers()
        return source

    def copyfile(self, source, outputfile):
        length = getattr(self, "range_length", None)
        if length is None:
            return super().copyfile(source, outputfile)
        self.range_length = None
        while length:
            data = source.read(min(128 * 1024, length))
            if not data:
                break
            outputfile.write(data)
            length -= len(data)


    def list_directory(self, path):
        self.send_error(404)
        return None


if __name__ == "__main__":
    handler = partial(SiteHandler, directory=str(BUILD))
    with ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "8088"))), handler) as server:
        server.serve_forever()
