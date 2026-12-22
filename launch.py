"""Launch the local research dashboard."""
from backend.launch import main

if __name__ == "__main__":
    from backend.server import app
    main(app)
