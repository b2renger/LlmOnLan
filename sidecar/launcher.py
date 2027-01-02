# Bundled Open WebUI launcher.
#
# The packaged sidecar is a self-contained Python (no system Python dependency)
# that runs:  python launcher.py serve --host 127.0.0.1 --port <p>
#
# Open WebUI's console entry point is `open_webui:app` (a Typer app) and
# there is NO `python -m open_webui` form, so we import the Typer app and drive
# it with argv. This keeps the invocation path-independent (no pip console-script
# shebang that would break once the bundle is relocated by the installer).

# Only when started as the program: Open WebUI reads a schedule in a process of its own (its automations, the repeated
# events of its calendar), which loads this file once more, and would start a second server (up to v0.2.39 every
# schedule was refused: docs/spike/runs/owui_automations_check.js). The installed app starts the copy in its own
# resources (shell/src/main/paths.ts), so a correction here needs no new download of the bundle.

if __name__ == "__main__":
    import sys

    from open_webui import app  # Typer application (the `open-webui` CLI)

    # Forward everything after `launcher.py` (e.g. `serve --host .. --port ..`).
    sys.argv = ["open-webui"] + sys.argv[1:]
    app()
