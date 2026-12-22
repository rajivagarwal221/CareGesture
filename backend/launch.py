import errno
import http.client
import socket
import webbrowser
import uvicorn

HOST = "127.0.0.1"

def running(port):
    connection = http.client.HTTPConnection(HOST, port, timeout=1.5)
    try:
        connection.request("GET", "/")
        with connection.getresponse() as response:
            return response.status == 200 and b"<title>CareGesture Micro</title>" in response.read(2048)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        connection.close()

def reserve(first=8765):
    # Keep the bound socket until Uvicorn takes it, even on simultaneous launches.
    for port in [*range(first, first + 10), 0]:
        sock = socket.socket()
        try:
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            sock.bind((HOST, port))
            sock.listen(128)
            return sock, sock.getsockname()[1]
        except OSError as exc:
            sock.close()
            if not port or exc.errno not in (errno.EADDRINUSE, errno.EACCES, 10048, 10013):
                raise
            if running(port):
                return None, port
    raise RuntimeError("No local port available")

def main(app, browser=True):
    sock, port = reserve()
    url = f"http://{HOST}:{port}/"
    def show():
        print(f"CareGesture Micro  {url}", flush=True)
        if browser:
            webbrowser.open(url)
    if sock is None:
        show()
        return
    class LocalServer(uvicorn.Server):
        async def startup(self, sockets=None):
            await super().startup(sockets=sockets)
            if self.started:
                show()
    with sock:
        LocalServer(uvicorn.Config(app, host=HOST, port=port)).run(sockets=[sock])

if __name__ == "__main__":
    from .server import app
    main(app)
