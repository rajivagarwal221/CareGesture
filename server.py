"""Compatibility entry point for the local server."""
import sys
from backend import server

if __name__ == "__main__":
    from backend.launch import main
    main(server.app, browser=False)
else:
    sys.modules[__name__] = server
