"""En GitHub Actions, cada prueba que falla deja un aviso que se lee sin abrir el registro."""

import os


def pytest_terminal_summary(terminalreporter):
    if not os.environ.get("GITHUB_ACTIONS"):
        return
    for estado in ("failed", "error"):
        for r in terminalreporter.stats.get(estado, []):
            lineas = [x[1:].strip() for x in str(r.longrepr).splitlines() if x.startswith("E ")]
            motivo = "%0A".join(lineas[:12]).replace("\n", " ")
            terminalreporter.write_line(f"::error title={r.nodeid}::{motivo or 'falló sin mensaje'}")
