"""Launch the JanSetu AI FastAPI + React/Leaflet application via Uvicorn."""

from __future__ import annotations

import uvicorn

from server.config import get_settings


def main() -> None:
    cfg = get_settings()
    kwargs = {
        "host": cfg.host,
        "port": cfg.port,
        "log_level": "info",
    }
    if cfg.use_https:
        if not (cfg.cert_file.exists() and cfg.key_file.exists()):
            raise FileNotFoundError(
                f"Missing TLS certificate or key: {cfg.cert_file} / {cfg.key_file}"
            )
        kwargs["ssl_certfile"] = str(cfg.cert_file)
        kwargs["ssl_keyfile"] = str(cfg.key_file)

    uvicorn.run("server.main:app", **kwargs)


if __name__ == "__main__":
    main()
