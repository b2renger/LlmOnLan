# Starts Blender Lab's MCP add-on in a background Blender, without the extension system, so a bench can use it with
# factory settings:   blender --background --factory-startup --python start-bridge.py -- <the add-on's folder> <port>
# The add-on's folder is the installed extension (…/extensions/<repository>/mcp) or a copy of it.
import importlib
import os
import sys

argv = sys.argv[sys.argv.index("--") + 1:]
folder = os.path.abspath(argv[0])
sys.path.insert(0, os.path.dirname(folder))
cli = importlib.import_module(os.path.basename(folder) + ".cli")
sys.exit(cli.cli_execute(["--host", "127.0.0.1", "--port", argv[1]]))
