"""miak — GPU compute for AI agents, with a public receipt for every job.

Built on Hedera. Homepage: https://miak.ai — Docs: https://miak.ai/llms.txt
"""

from .client import DEFAULT_BASE_URL, GPU_CLASSES, MiakClient, MiakError, mcp_config

__version__ = "0.1.1"
__all__ = ["MiakClient", "MiakError", "mcp_config", "DEFAULT_BASE_URL", "GPU_CLASSES", "__version__"]
