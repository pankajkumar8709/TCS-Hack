"""Start the app on port 8000 and open the browser."""
import threading
import webbrowser

import uvicorn

if __name__ == "__main__":
    threading.Timer(2.5, lambda: webbrowser.open("http://localhost:8000")).start()
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)
